package com.erick.fiin;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.Locale;

public class BankNotificationListener extends NotificationListenerService {
    private static final Object LOCK = new Object();

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null || sbn.getPackageName() == null) return;
        SharedPreferences settings = getSharedPreferences(BankNotificationParser.PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences prefs = getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
        String deliveryKey = sbn.getKey() + "@" + sbn.getNotification().when;
        if (deliveryKey.equals(settings.getString("last_delivery_key", ""))) return;
        settings.edit().putString("last_delivery_key", deliveryKey).commit();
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
        boolean autoEnabled = !"false".equals(settings.getString("fiin_auto_detect_enabled", "true"));
        if (!autoEnabled) { BankNotificationParser.appendLog(this, "Pausado por usuario en Ajustes"); return; }
        boolean feeEnabled = !"false".equals(settings.getString("fiin_interbank_fee_enabled", "true"));
        String bigText = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_BIG_TEXT);
        String fullContent = (title + " " + text + " " + bigText).trim();
        String lower = fullContent.toLowerCase(Locale.ROOT);
        if (BankNotificationParser.isPromo(lower)) { BankNotificationParser.appendLog(this, "Omitido promo/info"); return; }
        Double amount = BankNotificationParser.parseAmount(lower);
        if (amount == null || amount <= 0) return;
        String type = BankNotificationParser.classifyType(lower, pkg);
        if (type == null) { BankNotificationParser.appendLog(this, "Omitido sin verbo de transacción"); return; }
        String uid = settings.getString(BankNotificationParser.PREF_FIIN_UID, "");
        if (uid == null || uid.isEmpty()) { BankNotificationParser.appendLog(this, "ERR: fiin_uid vacio - abre la app"); return; }
        String bankAccountId = settings.getString(BankNotificationParser.PREF_FIIN_DEFAULT_BANK_ID, "");
        String cashWalletId = settings.getString(BankNotificationParser.PREF_FIIN_CASH_WALLET_ID, "");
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
        String rawSubject = (title + " " + text).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
        String feeSuffix = "";
        if ("expense".equals(type) && !cashWithdrawal) {
            double learnedFee = BankFeeLearner.feeFor(prefs, rawSubject);
            if (learnedFee > 0) {
                amount = Math.round((amount + learnedFee) * 100.0) / 100.0;
                feeSuffix = " (+$" + String.format(Locale.US, "%.2f", learnedFee) + " comisión)";
            }
        }
        String fingerprint = type + "_" + String.format(Locale.US, "%.2f", amount);
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            long lastAt = prefs.getLong("last_tx_dedup_at", 0L);
            if (fingerprint.equals(prefs.getString("last_tx_dedup", "")) && now - lastAt < 300_000L) {
                BankNotificationParser.appendLog(this, "Omitido duplicado (5m): " + fingerprint); return;
            }
            SharedPreferences.Editor editor = prefs.edit();
            editor.putString("last_tx_dedup", fingerprint).putLong("last_tx_dedup_at", now).commit();
        }
        BankNotificationParser.appendLog(this, "Detectado: " + type + " $" + amount + " | uid=" + uid + " | acc=" + bankAccountId);
        long createdAt = System.currentTimeMillis();
        if (cashWithdrawal && !cashWalletId.isEmpty() && !bankAccountId.isEmpty()) {
            BankNotificationWriter.saveCashWithdrawal(this, uid, bankAccountId, cashWalletId, pkg, amount, createdAt);
        } else {
            String note = cleanMerchantNote(title, fullContent, settings) + feeSuffix;
            BankNotificationWriter.saveTransactionAndBalance(this, uid, bankAccountId, pkg, note, rawSubject, type, amount, interbankFee, createdAt);
        }
    }

    public static String detectCategory(String rawText, SharedPreferences prefs) {
        return BankNotificationText.detectCategory(rawText, prefs);
    }

    static String cleanMerchantNote(String title, String text, SharedPreferences prefs) {
        return BankNotificationText.cleanMerchantNote(title, text, prefs);
    }

    public static String detectCategory(String text, String type) {
        return BankNotificationText.detectCategory(text, type);
    }

    public static String detectCategory(String text) {
        return BankNotificationText.detectCategory(text);
    }
}
