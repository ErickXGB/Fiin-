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
    private static final String PENDING = "last_bank_debit";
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
        boolean autoEnabled = !"false".equals(settings.getString("fiin_auto_detect_enabled", "true")), feeEnabled = !"false".equals(settings.getString("fiin_interbank_fee_enabled", "true"));
        if (!autoEnabled) { BankNotificationParser.appendLog(this, "Pausado por usuario en Ajustes"); return; }
        String bigText = extras == null ? "" : BankNotificationParser.text(extras, Notification.EXTRA_BIG_TEXT), fullContent = (title + " " + text + " " + bigText).trim(), lower = fullContent.toLowerCase(Locale.ROOT);
        if (BankNotificationParser.isPromo(lower)) { BankNotificationParser.appendLog(this, "Omitido promo/info"); return; }
        Double amount = BankNotificationParser.parseAmount(lower);
        if (amount == null || amount <= 0) return;
        String type = BankNotificationParser.classifyType(lower, pkg);
        if (type == null) { BankNotificationParser.appendLog(this, "Omitido sin verbo de transacción"); return; }
        String uid = settings.getString(BankNotificationParser.PREF_FIIN_UID, "");
        if (uid == null || uid.isEmpty()) { BankNotificationParser.appendLog(this, "ERR: fiin_uid vacio - abre la app"); return; }
        String bankAccountId = settings.getString(BankNotificationParser.PREF_FIIN_DEFAULT_BANK_ID, ""), cashWalletId = settings.getString(BankNotificationParser.PREF_FIIN_CASH_WALLET_ID, "");
        boolean cashWithdrawal = lower.contains("cajero") || lower.contains("retiro de efectivo"), sentTransfer = !cashWithdrawal && (lower.contains("transferencia enviada") || lower.contains("transferiste"));
        boolean otherBank = BankNotificationParser.containsAny(lower, "banco de guayaquil", "banco guayaquil", "pichincha", "pacifico", "pacífico", "bolivariano", "internacional", "austro", "machala", "solidario", "cooprogreso", "jep", "otra entidad", "interbancaria");
        boolean produbancoDestination = BankNotificationParser.containsAny(lower, "a produbanco", "hacia produbanco", "para produbanco", "destino produbanco", "a la cuenta produbanco", "a tu cuenta produbanco", "a banco produbanco");
        boolean interbankFee = "expense".equals(type) && sentTransfer && otherBank && !produbancoDestination && feeEnabled;
        if (interbankFee) amount = Math.round((amount + 0.41) * 100.0) / 100.0;
        String rawSubject = (title + " " + text).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim(), feeSuffix = "";
        if ("expense".equals(type) && !cashWithdrawal) {
            double learnedFee = BankFeeLearner.feeFor(prefs, rawSubject);
            if (learnedFee > 0) { amount = Math.round((amount + learnedFee) * 100.0) / 100.0; feeSuffix = " (+$" + String.format(Locale.US, "%.2f", learnedFee) + " comisión)"; }
        }
        String currentBankName = resolveBankName(pkg, title), fingerprint = type + "_" + String.format(Locale.US, "%.2f", amount);
        synchronized (LOCK) {
            long now = System.currentTimeMillis(), lastAt = prefs.getLong("last_tx_dedup_at", 0L);
            if (fingerprint.equals(prefs.getString("last_tx_dedup", "")) && now - lastAt < 300_000L) { BankNotificationParser.appendLog(this, "Omitido duplicado (5m): " + fingerprint); return; }
            prefs.edit().putString("last_tx_dedup", fingerprint).putLong("last_tx_dedup_at", now).commit();
        }
        BankNotificationParser.appendLog(this, "Detectado: " + type + " $" + amount + " | uid=" + uid + " | acc=" + bankAccountId);
        long createdAt = System.currentTimeMillis();
        if (cashWithdrawal && !cashWalletId.isEmpty() && !bankAccountId.isEmpty()) { BankNotificationWriter.saveCashWithdrawal(this, uid, bankAccountId, cashWalletId, pkg, amount, createdAt); return; }
        if ("income".equals(type) && mergeOwnTransfer(prefs, uid, bankAccountId, currentBankName, amount)) return;
        String note = cleanMerchantNote(title, fullContent, settings) + feeSuffix;
        BankNotificationWriter.saveTransactionAndBalance(this, uid, bankAccountId, pkg, note, rawSubject, type, amount, interbankFee, createdAt);
        if ("expense".equals(type) && !bankAccountId.isEmpty()) capturePendingDebit(prefs, uid, bankAccountId, currentBankName, type, amount, interbankFee ? Math.round((amount - 0.41) * 100.0) / 100.0 : amount, createdAt);
    }
    private void capturePendingDebit(SharedPreferences prefs, String uid, String accountId, String accountName, String type, double amount, double baseAmount, long createdAt) {
        final com.google.firebase.firestore.ListenerRegistration[] reg = new com.google.firebase.firestore.ListenerRegistration[1];
        reg[0] = com.google.firebase.firestore.FirebaseFirestore.getInstance().collection("users").document(uid).collection("transactions")
                .whereEqualTo("accountId", accountId).whereEqualTo("type", type).whereEqualTo("amount", amount)
                .addSnapshotListener((snapshot, error) -> {
                    if (error != null) { if (reg[0] != null) reg[0].remove(); return; }
                    if (snapshot == null) return;
                    for (com.google.firebase.firestore.DocumentSnapshot doc : snapshot.getDocuments()) {
                        if (!sameCreatedAt(doc.get("createdAt"), createdAt)) continue;
                        savePendingDebit(prefs, doc.getId(), accountId, accountName, baseAmount, amount);
                        if (reg[0] != null) reg[0].remove();
                        return;
                    }
                });
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { if (reg[0] != null) reg[0].remove(); }, 10_000L);
    }
    private static boolean sameCreatedAt(Object value, long createdAt) {
        long stored = value instanceof Number ? ((Number) value).longValue() : value instanceof com.google.firebase.Timestamp ? ((com.google.firebase.Timestamp) value).toDate().getTime() : value instanceof java.util.Date ? ((java.util.Date) value).getTime() : -1L;
        return stored >= 0 && Math.abs(stored - createdAt) <= 5000L;
    }
    private void savePendingDebit(SharedPreferences prefs, String docId, String accountId, String accountName, double baseAmount, double totalDebited) {
        try {
            org.json.JSONObject data = new org.json.JSONObject();
            data.put("docId", docId); data.put("accountId", accountId); data.put("accountName", accountName);
            data.put("amount", baseAmount); data.put("totalDebited", totalDebited); data.put("ts", System.currentTimeMillis());
            synchronized (LOCK) { prefs.edit().putString(PENDING, data.toString()).commit(); }
        } catch (Exception ignored) {}
    }
    private boolean mergeOwnTransfer(SharedPreferences prefs, String uid, String currentAccountId, String currentBankName, double incomeAmount) {
        String raw = prefs.getString(PENDING, "");
        if (raw.isEmpty() || currentAccountId.isEmpty()) return false;
        try {
            org.json.JSONObject last = new org.json.JSONObject(raw);
            String docId = last.optString("docId", ""), sourceAccountId = last.optString("accountId", "");
            long ts = last.optLong("ts", 0L);
            double base = last.optDouble("amount", 0), total = last.optDouble("totalDebited", 0);
            boolean recent = System.currentTimeMillis() - ts < 300_000L;
            boolean different = !sourceAccountId.isEmpty() && !sourceAccountId.equals(currentAccountId);
            boolean sameAmount = Math.abs(base - incomeAmount) < 0.02 || Math.abs((total - 0.41) - incomeAmount) < 0.02;
            if (!recent || !different || !sameAmount || docId.isEmpty()) return false;
            String sourceName = last.optString("accountName", "Banco");
            String note = "Transferencia propia (" + sourceName + " → " + currentBankName + ")";
            com.google.firebase.firestore.FirebaseFirestore db = com.google.firebase.firestore.FirebaseFirestore.getInstance();
            db.collection("users").document(uid).collection("transactions").document(docId)
                    .update("type", "transfer", "toAccountId", currentAccountId, "toAccountName", currentBankName,
                            "category", "Transferencia", "note", note);
            db.collection("users").document(uid).collection("accounts").document(currentAccountId)
                    .update("balance", com.google.firebase.firestore.FieldValue.increment(incomeAmount));
            synchronized (LOCK) { prefs.edit().remove(PENDING).commit(); }
            BankNotificationParser.appendLog(this, "Transferencia propia detectada: $" + String.format(Locale.US, "%.2f", incomeAmount) + " de " + sourceName + " a " + currentBankName);
            notifyTransfer(sourceName, currentBankName, incomeAmount);
            return true;
        } catch (Exception ignored) { return false; }
    }
    private void notifyTransfer(String source, String target, double amount) {
        android.app.NotificationManager manager = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        String channel = "fiin_transfers";
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            manager.createNotificationChannel(new android.app.NotificationChannel(channel, "Fiin", android.app.NotificationManager.IMPORTANCE_DEFAULT));
        }
        Notification.Builder builder = android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O
                ? new Notification.Builder(this, channel) : new Notification.Builder(this);
        String message = "Transferencia detectada: $" + String.format(Locale.US, "%.2f", amount) + " de " + source + " a " + target;
        builder.setSmallIcon(getApplicationInfo().icon).setContentTitle("Fiin").setContentText(message).setAutoCancel(true);
        manager.notify((int) (System.currentTimeMillis() & 0x7fffffff), builder.build());
    }
    private static String resolveBankName(String pkg, String title) {
        String[] keys = {"produbanco", "pichincha", "guayaquil", "pacifico", "bolivariano", "internacional", "austro", "machala", "solidario", "cooprogreso", "jep", "wallet"};
        String[] names = {"Produbanco", "Banco Pichincha", "Banco de Guayaquil", "Banco del Pacífico", "Bolivariano", "Banco Internacional", "Banco del Austro", "Banco de Machala", "Banco Solidario", "Cooprogreso", "JEP", "Google Wallet"};
        for (int i = 0; i < keys.length; i++) if (pkg.contains(keys[i])) return names[i];
        String clean = title == null ? "" : title.trim();
        return clean.isEmpty() ? pkg : clean;
    }
    public static String detectCategory(String rawText, SharedPreferences prefs) { return BankNotificationText.detectCategory(rawText, prefs); }
    static String cleanMerchantNote(String title, String text, SharedPreferences prefs) { return BankNotificationText.cleanMerchantNote(title, text, prefs); }
    public static String detectCategory(String text, String type) { return BankNotificationText.detectCategory(text, type); }
    public static String detectCategory(String text) { return BankNotificationText.detectCategory(text); }
}
