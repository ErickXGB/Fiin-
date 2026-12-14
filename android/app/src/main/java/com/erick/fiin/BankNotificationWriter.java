package com.erick.fiin;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.WriteBatch;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class BankNotificationWriter {
    private static final String TAG = "BankNotification";
    private static final String CHANNEL_ID = "fiin_auto_detection";

    private BankNotificationWriter() {}

    static void saveCashWithdrawal(Context ctx, String uid, String bankAccountId, String cashWalletId, String pkg, double amount, long createdAt) {
        FirebaseFirestore db = FirebaseFirestore.getInstance();
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
        WriteBatch batch = db.batch();
        DocumentReference txRef = db.collection("users").document(uid).collection("transactions").document();
        String type = "transfer";
        Map<String, Object> tx = new HashMap<>();
        tx.put("type", type);
        tx.put("amount", amount);
        tx.put("accountId", bankAccountId);
        tx.put("toAccountId", cashWalletId);
        tx.put("category", "Transferencia");
        tx.put("note", "Retiro en cajero automático");
        tx.put("date", today);
        tx.put("createdAt", createdAt);
        batch.set(txRef, tx);
        DocumentReference bankRef = db.collection("users").document(uid).collection("accounts").document(bankAccountId);
        DocumentReference cashRef = db.collection("users").document(uid).collection("accounts").document(cashWalletId);
        batch.update(bankRef, "balance", FieldValue.increment(-amount));
        batch.update(cashRef, "balance", FieldValue.increment(amount));
        batch.commit()
                .addOnSuccessListener(aVoid -> {
                    BankNotificationParser.appendLog(ctx, "OK Firestore: " + type + " $" + amount);
                    showConfirmationNotification(ctx, type, amount, friendlyBankName(pkg));
                })
                .addOnFailureListener(e -> {
                    Log.e(TAG, "Error guardando retiro en cajero", e);
                    BankNotificationParser.appendLog(ctx, "ERR Firestore: " + e.getMessage());
                });
    }
    static void saveTransactionAndBalance(Context ctx, String uid, String accountId, String pkg, String title,
                                          String fullText, String type, double amount, boolean interbankFee, long createdAt) {
        FirebaseFirestore db = FirebaseFirestore.getInstance();
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
        WriteBatch batch = db.batch();
        DocumentReference txRef = db.collection("users").document(uid).collection("transactions").document();
        Map<String, Object> tx = new HashMap<>();
        SharedPreferences prefs = ctx.getSharedPreferences(BankNotificationParser.PREFS_NAME, Context.MODE_PRIVATE);
        tx.put("type", type);
        tx.put("amount", amount);
        tx.put("category", "income".equals(type) ? "Salario" : BankNotificationListener.detectCategory(fullText, prefs));
        tx.put("date", today);
        String note = extractCleanNote(title, fullText);
        if (interbankFee) note += " (+$0.41 comisión interbancaria)";
        tx.put("note", note);
        tx.put("createdAt", createdAt);
        if (accountId != null && !accountId.isEmpty()) {
            tx.put("accountId", accountId);
            DocumentReference accRef = db.collection("users").document(uid).collection("accounts").document(accountId);
            batch.update(accRef, "balance", FieldValue.increment("income".equals(type) ? amount : -amount));
        }
        batch.set(txRef, tx);
        batch.commit()
                .addOnSuccessListener(aVoid -> {
                    BankNotificationParser.appendLog(ctx, "OK Firestore: " + type + " $" + amount);
                    showConfirmationNotification(ctx, type, amount, friendlyBankName(pkg));
                })
                .addOnFailureListener(e -> {
                    Log.e(TAG, "Error guardando transacción detectada", e);
                    String fingerprint = type + "_" + String.format(Locale.US, "%.2f", amount);
                    if (fingerprint.equals(prefs.getString(BankNotificationParser.PREF_LAST_TX_FINGERPRINT, ""))) {
                        prefs.edit().remove(BankNotificationParser.PREF_LAST_TX_FINGERPRINT)
                                .remove(BankNotificationParser.PREF_LAST_TX_TIMESTAMP).apply();
                    }
                    BankNotificationParser.appendLog(ctx, "ERR Firestore: " + e.getMessage());
                });
    }
    private static String extractCleanNote(String title, String fullText) {
        String note = title == null ? "" : title;
        if (fullText != null && !fullText.isEmpty()) {
            Matcher m = Pattern.compile("(?i)(?:a\\s+la\\s+cuenta|a\\s+favor\\s+de|en)\\s+([^.,;\\n]+)")
                    .matcher(fullText);
            if (m.find()) {
                String target = m.group(1).trim();
                if (!target.isEmpty()) note = (note.isEmpty() ? "Transferencia" : note) + " · " + target;
            }
        }
        if (note.trim().isEmpty()) note = fullText == null ? "Transacción bancaria" : fullText;
        note = note.trim();
        return note.length() > 60 ? note.substring(0, 60).trim() : note;
    }

    private static String friendlyBankName(String pkg) {
        if (pkg.contains("produbanco")) return "Produbanco";
        if (pkg.contains("pichincha")) return "Banco Pichincha";
        if (pkg.contains("guayaquil")) return "Banco Guayaquil";
        if (pkg.contains("pacifico")) return "Banco del Pacífico";
        if (pkg.contains("bolivariano")) return "Banco Bolivariano";
        if (pkg.contains("deuna")) return "DeUna";
        if (pkg.contains("payphone")) return "Payphone";
        if (pkg.contains("wallet")) return "Google Wallet";
        return "Banco";
    }

    private static void showConfirmationNotification(Context ctx, String type, double amount, String accountName) {
        Context context = ctx.getApplicationContext();
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Detección Automática Fiin", NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("Notificaciones de gastos e ingresos bancarios registrados automáticamente");
            manager.createNotificationChannel(channel);
        }
        String formattedAmount = String.format(Locale.US, "%.2f", amount);
        String message = "transfer".equals(type)
                ? "Fiin registró un retiro de $" + formattedAmount + " a tu billetera"
                : "Fiin registró " + ("income".equals(type) ? "+" : "-") + "$" + formattedAmount + " en " + accountName;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_fiin)
                .setColor(android.graphics.Color.parseColor("#881337"))
                .setContentTitle("Movimiento registrado")
                .setContentText(message)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true);
        manager.notify((int) System.currentTimeMillis(), builder.build());
    }
}
