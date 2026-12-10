package com.erick.fiin;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class BankNotificationParser {
    static final String PREFS_NAME = "CapacitorStorage";
    static final String PREF_LAST_TX_FINGERPRINT = "last_tx_fingerprint";
    static final String PREF_LAST_TX_TIMESTAMP = "last_tx_timestamp";
    static final String PREF_FIIN_UID = "fiin_uid";
    static final String PREF_FIIN_DEFAULT_BANK_ID = "fiin_default_bank_id";
    static final String PREF_FIIN_CASH_WALLET_ID = "fiin_cash_wallet_id";

    private static final String TAG = "BankNotification";
    private static final String PREF_BANK_LOG = "bank_listener_log";
    private static final String[] BANK_PACKAGES = {
            "produbanco", "pichincha", "guayaquil", "pacifico",
            "bolivariano", "walletnfcrel", "deuna", "payphone"
    };
    private static final Pattern PROMO_OR_INTERNAL_PATTERN = Pattern.compile(
            "(?i)(ahorra|te\\s+devolvemos|aplican\\s+tyc|t[eé]rminos\\s+y\\s+condiciones|promoci[oó]n|descuento|cashback|participa|gana|sorteo|invita|flexiahorro|redondeamos|ahorrar\\s+por\\s+ahorrar|clave\\s+temporal|otp)"
    );
    private static final Pattern AMOUNT_PATTERN = Pattern.compile(
            "(?i)(?:\\$|usd)\\s*([0-9]+(?:[.,][0-9]{1,2})?)"
    );
    private static final Pattern INCOME_PATTERN = Pattern.compile(
            "(?i)(recibiste|recibida|recibido|acreditaci[oó]n|se\\s+acredit[oó]|abono|abonado|dep[oó]sito|te\\s+transfiri[oó])"
    );
    private static final Pattern EXPENSE_PATTERN = Pattern.compile(
            "(?i)(consumo|compraste|pagaste|pago\\s+realizado|pago\\s+exitoso|debitado|d[eé]bito|retiro|transferencia\\s+enviada|transferiste|recarga)"
    );

    private BankNotificationParser() {}

    static String text(Bundle extras, String key) {
        CharSequence value = extras.getCharSequence(key);
        return value == null ? "" : value.toString().trim();
    }

    static boolean isBankPackage(String pkg) {
        for (String bank : BANK_PACKAGES) if (pkg.contains(bank)) return true;
        return false;
    }

    static boolean isPromo(String lower) {
        return PROMO_OR_INTERNAL_PATTERN.matcher(lower).find();
    }

    static void appendLog(Context ctx, String msg) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String time = new SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(new Date());
            String line = "[" + time + "] " + msg;
            String current = prefs.getString(PREF_BANK_LOG, "");
            String combined = current == null || current.isEmpty() ? line : current + "\n" + line;
            String[] lines = combined.split("\n");
            StringBuilder history = new StringBuilder();
            for (int i = Math.max(0, lines.length - 8); i < lines.length; i++) {
                if (history.length() > 0) history.append('\n');
                history.append(lines[i]);
            }
            prefs.edit().putString(PREF_BANK_LOG, history.toString()).apply();
        } catch (Exception e) {
            Log.w(TAG, "Error escribiendo bank_listener_log", e);
        }
    }

    static Double parseAmount(String text) {
        Matcher matcher = AMOUNT_PATTERN.matcher(text);
        if (!matcher.find()) return null;
        try {
            return Double.parseDouble(matcher.group(1).replace(" ", "").replace(',', '.'));
        } catch (Exception e) {
            Log.w(TAG, "Error parseando monto", e);
            return null;
        }
    }

    static String classifyType(String lower, String pkg) {
        if (INCOME_PATTERN.matcher(lower).find()) return "income";
        if (EXPENSE_PATTERN.matcher(lower).find()
                || pkg.equals("com.google.android.apps.walletnfcrel")) return "expense";
        return null;
    }

    static String detectCategory(String text, String type) {
        if ("income".equals(type)) return "Salario";
        String lower = text == null ? "" : text.toLowerCase(Locale.ROOT);
        if (containsAny(lower, "hypermarket", "aki", "supermaxi", "megamaxi", "tia", "mi comisariato")) return "Comida";
        if (containsAny(lower, "tuenti", "recarga", "combo", "cnt", "claro", "movistar", "tigo", "netlife")) return "Hogar";
        return "Otros";
    }

    static String detectCategory(String text) {
        return detectCategory(text, "expense");
    }

    static boolean containsAny(String source, String... keywords) {
        for (String keyword : keywords) if (source.contains(keyword)) return true;
        return false;
    }
}
