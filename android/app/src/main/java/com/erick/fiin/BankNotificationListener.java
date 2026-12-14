package com.erick.fiin;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

import java.util.Iterator;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class BankNotificationListener extends NotificationListenerService {
    private static final Object LOCK = new Object();

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null || sbn.getPackageName() == null) return;
        if ((sbn.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        String packageName = sbn.getPackageName();
        if (packageName.equals("com.erick.fiin") || packageName.startsWith("com.erick.fiin.")) return;
        Bundle extras = sbn.getNotification().extras;
        String title = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_TITLE);
        String text = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_TEXT);
        if (title.isEmpty() && text.isEmpty()) return;
        BankNotificationParser.appendLog(this, "pkg=" + packageName + " | " + title + " - " + text);
        String pkg = packageName.toLowerCase(Locale.ROOT);
        if (!BankNotificationParser.isBankPackage(pkg)) return;
        SharedPreferences prefs = getSharedPreferences(BankNotificationParser.PREFS_NAME, Context.MODE_PRIVATE);
        boolean autoEnabled = !"false".equals(prefs.getString("fiin_auto_detect_enabled", "true"));
        if (!autoEnabled) { BankNotificationParser.appendLog(this, "Pausado por usuario en Ajustes"); return; }
        boolean feeEnabled = !"false".equals(prefs.getString("fiin_interbank_fee_enabled", "true"));
        String bigText = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_BIG_TEXT);
        String fullContent = (title + " " + text + " " + bigText).trim();
        String lower = fullContent.toLowerCase(Locale.ROOT);
        if (BankNotificationParser.isPromo(lower)) { BankNotificationParser.appendLog(this, "Omitido promo/info"); return; }
        Double amount = BankNotificationParser.parseAmount(lower);
        if (amount == null || amount <= 0) return;
        String type = BankNotificationParser.classifyType(lower, pkg);
        if (type == null) { BankNotificationParser.appendLog(this, "Omitido sin verbo de transacción"); return; }
        String uid = prefs.getString(BankNotificationParser.PREF_FIIN_UID, "");
        if (uid == null || uid.isEmpty()) { BankNotificationParser.appendLog(this, "ERR: fiin_uid vacio - abre la app"); return; }
        String bankAccountId = prefs.getString(BankNotificationParser.PREF_FIIN_DEFAULT_BANK_ID, "");
        String cashWalletId = prefs.getString(BankNotificationParser.PREF_FIIN_CASH_WALLET_ID, "");
        boolean cashWithdrawal = lower.contains("cajero") || lower.contains("retiro de efectivo");
        boolean sentTransfer = !cashWithdrawal && (lower.contains("transferencia enviada") || lower.contains("transferiste"));
        boolean otherBank = BankNotificationParser.containsAny(lower, "banco de guayaquil", "banco guayaquil", "pichincha",
                "pacifico", "pacífico", "bolivariano", "internacional", "austro", "machala",
                "solidario", "cooprogreso", "jep", "otra entidad", "interbancaria");
        boolean produbancoDestination = BankNotificationParser.containsAny(lower, "a produbanco", "hacia produbanco",
                "para produbanco", "destino produbanco", "a la cuenta produbanco",
                "a tu cuenta produbanco", "a banco produbanco");
        boolean interbankFee = false;
        if ("expense".equals(type) && sentTransfer && otherBank && !produbancoDestination && feeEnabled) {
            amount = Math.round((amount + 0.41) * 100.0) / 100.0;
            interbankFee = true;
        }
        String fingerprint = type + "_" + String.format(Locale.US, "%.2f", amount);
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            long lastTimestamp = prefs.getLong(BankNotificationParser.PREF_LAST_TX_TIMESTAMP, 0L);
            String lastFingerprint = prefs.getString(BankNotificationParser.PREF_LAST_TX_FINGERPRINT, "");
            if (fingerprint.equals(lastFingerprint) && (now - lastTimestamp) < 300_000L) {
                BankNotificationParser.appendLog(this, "Omitido duplicado (5m): " + fingerprint);
                return;
            }
            prefs.edit().putString(BankNotificationParser.PREF_LAST_TX_FINGERPRINT, fingerprint)
                    .putLong(BankNotificationParser.PREF_LAST_TX_TIMESTAMP, now).commit();
        }
        BankNotificationParser.appendLog(this, "Detectado: " + type + " $" + amount + " | uid=" + uid + " | acc=" + bankAccountId);
        long createdAt = System.currentTimeMillis();
        if (cashWithdrawal && !cashWalletId.isEmpty() && !bankAccountId.isEmpty()) {
            BankNotificationWriter.saveCashWithdrawal(this, uid, bankAccountId, cashWalletId, pkg, amount, createdAt);
        } else {
            String note = cleanMerchantNote(title, fullContent, prefs);
            String categoryText = fullContent.replaceAll("(?i)(a\\s+la\\s+cuenta|a\\s+favor\\s+de|en)\\s+[^.,;\\n]+", " ");
            BankNotificationWriter.saveTransactionAndBalance(this, uid, bankAccountId, pkg, note, categoryText, type, amount, interbankFee, createdAt);
        }
    }
    public static String detectCategory(String rawText, SharedPreferences prefs) {
        if (rawText == null) return "Otros";
        String t = rawText.toLowerCase(Locale.ROOT);
        if (prefs != null) try {
            JSONObject rules = new JSONObject(prefs.getString("fiin_merchant_rules", "{}"));
            Iterator<String> keys = rules.keys();
            while (keys.hasNext()) {
                String key = keys.next(); String val = rules.optString(key, "");
                if (!key.isEmpty() && !val.isEmpty() && t.contains(key.toLowerCase(Locale.ROOT))) return val;
            }
        } catch (Exception ignored) {}
        if (BankNotificationParser.containsAny(t, "the smart roll", "smart roll", "sweet & coffee", "sweet and coffee",
                "juan valdez", "mcdonald", "kfc", "burger king", "pizza hut", "domino", "papa john", "carl's jr",
                "popeyes", "menestras", "cangrejo", "encebollado", "bolon", "restaurante", "cafe", "cafeteria",
                "panaderia", "supermaxi", "megamaxi", "mi comisariato", "tia", "aki", "gran aki", "coral",
                "tutis", "tuti", "pedidosya", "rappi", "uber eats")) return "Comida";
        if (BankNotificationParser.containsAny(t, "uber", "indrive", "didi", "cabify", "metrovia", "aerovia",
                "gasolinera", "primax", "petroecuador", "terpel", "mobil", "peaje", "atm", "parking", "parqueadero"))
            return "Transporte";
        if (BankNotificationParser.containsAny(t, "fybeca", "sana sana", "pharmacys", "cruz azul", "farmacia",
                "clinica", "hospital", "laboratorio", "interlab", "veris", "optica")) return "Salud";
        if (BankNotificationParser.containsAny(t, "alessa", "supercines", "cinemark", "multicines", "spotify",
                "netflix", "steam", "playstation", "epic games", "riot", "ticketshow", "deprati",
                "eta fashion", "marathon", "pycca") || Pattern.compile("\\brm\\b").matcher(t).find()) return "Ocio";
        if (BankNotificationParser.containsAny(t, "cnt", "claro", "movistar", "tuenti", "tigo", "netlife",
                "xtrim", "interagua", "cnel", "emapa", "ferreteria", "kiwi", "promart")) return "Hogar";
        return "Otros";
    }
    static String cleanMerchantNote(String title, String text, SharedPreferences prefs) {
        String source = ((title == null ? "" : title) + " " + (text == null ? "" : text)).toLowerCase(Locale.ROOT);
        String rules = prefs.getString("fiin_merchant_rules", "");
        Matcher keys = Pattern.compile("\"([^\"]+)\"\\s*:").matcher(rules);
        while (keys.find()) { String key = keys.group(1); if (source.contains(key.toLowerCase(Locale.ROOT))) return formatMerchant(key); }
        if (!rules.contains("{")) for (String token : rules.split("[,;|=\\[\\]{}'\"\\s:]+"))
            if (token.length() > 2 && source.contains(token.toLowerCase(Locale.ROOT))) return formatMerchant(token);
        String known = "the smart roll=The Smart Roll|alessa=ALESSA|supermaxi=Supermaxi|megamaxi=Megamaxi|mi comisariato=Mi Comisariato|sweet & coffee=Sweet & Coffee|kfc=KFC|mcdonald's=McDonald's|fybeca=Fybeca|sana sana=Sana Sana|primax=Primax|uber=Uber|indrive=inDrive|pedidosya=PedidosYa|tuti=Tuti|tia=Tía|deprati=De Prati|pycca=Pycca|coral=Coral|aki=AKI|santa isabel=Santa Isabel|wong=Wong|metro=Metro|pizza hut=Pizza Hut|domino's=Domino's|burger king=Burger King|starbucks=Starbucks|juan valdez=Juan Valdez|la favorita=La Favorita|el rosado=El Rosado";
        for (String item : known.split("\\|")) { String[] pair = item.split("=", 2); if (source.contains(pair[0])) return pair[1]; }
        String body = text == null ? "" : text.trim(); String low = body.toLowerCase(Locale.ROOT);
        boolean generic = body.length() < 4 || low.matches("(notificación|notificacion|mensaje|aviso|compra|consumo|pago|transacción|transaccion|tarjeta)");
        String clean = generic ? (title == null ? "" : title) : body;
        clean = clean.replaceFirst("(?i)^(consumo( con)? tarjeta( de (débito|debito|crédito|credito))?|compra( aprobada| realizada)?|pago( con tarjeta| exitoso| realizado)?)\\s*(en|:|-|–)?\\s*", "");
        clean = clean.replaceFirst("(?i)\\s+(por\\s+\\$|por\\s+usd|el\\s+\\d{1,2}[/-]\\d{1,2}|a\\s+las\\s+\\d{1,2}:|en\\s+cuenta|tarjeta\\s+x+).*", "");
        clean = clean.replaceFirst("(?i)\\s+(guayaquil|gye|quito|uio|cuenca|ambato|manta|milagro|daule|samborondon|samborondón|ecuador|ec)\\b.*$", "");
        clean = clean.replaceAll("^[-–:.,\\s]+|[-–:.,\\s]+$", "").replaceAll("\\s{2,}", " ").trim();
        if (clean.isEmpty()) clean = title == null ? "" : title.trim();
        return clean.length() > 32 ? clean.substring(0, 32).trim() : clean;
    }
    private static String formatMerchant(String raw) {
        String value = raw.trim().replaceAll("\\s+", " ");
        if (value.length() <= 6) return value.toUpperCase(Locale.ROOT);
        StringBuilder out = new StringBuilder();
        for (String word : value.split(" ")) {
            if (word.isEmpty()) continue;
            if (out.length() > 0) out.append(' ');
            out.append(Character.toUpperCase(word.charAt(0))).append(word.substring(1).toLowerCase(Locale.ROOT));
        }
        return out.toString();
    }
    public static String detectCategory(String text, String type) {
        return "income".equals(type) ? "Salario" : detectCategory(text, (SharedPreferences) null);
    }
    public static String detectCategory(String text) {
        return detectCategory(text, (SharedPreferences) null);
    }
}
