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
        if (!autoEnabled) {
            BankNotificationParser.appendLog(this, "Pausado por usuario en Ajustes");
            return;
        }
        boolean feeEnabled = !"false".equals(prefs.getString("fiin_interbank_fee_enabled", "true"));

        String bigText = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_BIG_TEXT);
        String fullContent = (title + " " + text + " " + bigText).trim();
        String lower = fullContent.toLowerCase(Locale.ROOT);
        if (BankNotificationParser.isPromo(lower)) {
            BankNotificationParser.appendLog(this, "Omitido promo/info");
            return;
        }

        Double amount = BankNotificationParser.parseAmount(lower);
        if (amount == null || amount <= 0) return;
        String type = BankNotificationParser.classifyType(lower, pkg);
        if (type == null) {
            BankNotificationParser.appendLog(this, "Omitido sin verbo de transacción");
            return;
        }

        String uid = prefs.getString(BankNotificationParser.PREF_FIIN_UID, "");
        if (uid == null || uid.isEmpty()) {
            BankNotificationParser.appendLog(this, "ERR: fiin_uid vacio - abre la app");
            return;
        }
        String bankAccountId = prefs.getString(BankNotificationParser.PREF_FIIN_DEFAULT_BANK_ID, "");
        String cashWalletId = prefs.getString(BankNotificationParser.PREF_FIIN_CASH_WALLET_ID, "");

        boolean cashWithdrawal = lower.contains("cajero") || lower.contains("retiro de efectivo");
        boolean sentTransfer = !cashWithdrawal
                && (lower.contains("transferencia enviada") || lower.contains("transferiste"));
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
            BankNotificationWriter.saveTransactionAndBalance(this, uid, bankAccountId, pkg, title, fullContent, type, amount, interbankFee, createdAt);
        }
    }

    public static String detectCategory(String text, String type) {
        return BankNotificationParser.detectCategory(text, type);
    }

    public static String detectCategory(String text) {
        return BankNotificationParser.detectCategory(text);
    }
}
