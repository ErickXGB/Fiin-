package com.erick.fiin;

import android.content.SharedPreferences;
import org.json.JSONObject;
import java.util.Iterator;
import java.util.Locale;

final class BankFeeLearner {
    static double feeFor(SharedPreferences prefs, String subject) {
        if (subject == null || subject.isEmpty()) return 0;
        double total = 0;
        try {
            JSONObject fees = new JSONObject(prefs.getString("fiin_learned_fees", "{}"));
            Iterator<String> keys = fees.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                if (!key.isEmpty() && subject.contains(key.toLowerCase(Locale.ROOT))) {
                    total += fees.optDouble(key, 0);
                }
            }
        } catch (Exception ignored) {
            return 0;
        }
        return Math.round(total * 100.0) / 100.0;
    }
}
