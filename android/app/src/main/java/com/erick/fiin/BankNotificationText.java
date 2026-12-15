package com.erick.fiin;

import android.content.SharedPreferences;
import org.json.JSONObject;
import java.util.Iterator;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class BankNotificationText {
    static String detectCategory(String rawText, SharedPreferences prefs) {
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
        if (t.contains("pago de servicio")) return "Hogar";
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
        boolean service = source.contains("pago de servicio");
        String clean = generic ? (title == null ? "" : title) : body;
        if (service) clean = clean.replaceFirst("(?i)^pago de servicio\\s+(pago\\s+)?", "");
        clean = clean.replaceFirst("(?i)^(consumo( con)? tarjeta( de (débito|debito|crédito|credito))?|compra( aprobada| realizada)?|pago( con tarjeta| exitoso| realizado)?)\\s*(en|:|-|–)?\\s*", "");
        clean = clean.replaceFirst("(?i)\\s+(por\\s+\\$|por\\s+usd|el\\s+\\d{1,2}[/-]\\d{1,2}|a\\s+las\\s+\\d{1,2}:|en\\s+cuenta|tarjeta\\s+x+).*", "");
        if (!service) clean = clean.replaceFirst("(?i)\\s+(guayaquil|gye|quito|uio|cuenca|ambato|manta|milagro|daule|samborondon|samborondón|ecuador|ec)\\b.*$", "");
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

    static String detectCategory(String text, String type) {
        return "income".equals(type) ? "Salario" : detectCategory(text, (SharedPreferences) null);
    }

    static String detectCategory(String text) {
        return detectCategory(text, (SharedPreferences) null);
    }
}
