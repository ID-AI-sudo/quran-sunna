package app.quransunna.reader.widgets;

import android.content.Context;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import org.json.JSONArray;
import org.json.JSONObject;

/** Все шесть времён дня, следующий выделен. */
public class PrayerWideWidget extends QsWidget {
    private static final int[] CELLS = { R.id.w_c1, R.id.w_c2, R.id.w_c3, R.id.w_c4, R.id.w_c5, R.id.w_c6 };
    private static final int[] NAMES = { R.id.w_n1, R.id.w_n2, R.id.w_n3, R.id.w_n4, R.id.w_n5, R.id.w_n6 };
    private static final int[] TIMES = { R.id.w_t1, R.id.w_t2, R.id.w_t3, R.id.w_t4, R.id.w_t5, R.id.w_t6 };

    @Override
    RemoteViews render(Context c, JSONObject data) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_prayer_wide);
        v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "/prayer"));
        JSONObject prayer = data.optJSONObject("prayer");
        JSONObject next = Widgets.nextPrayer(prayer);
        if (next == null) {
            v.setTextViewText(R.id.w_city, c.getString(R.string.w_open));
            return v;
        }
        // сутки следующего намаза: список идёт по шесть времён на день
        JSONArray all = prayer.optJSONArray("times");
        int at = 0;
        for (int i = 0; i < all.length(); i++) {
            if (all.optJSONObject(i).optLong("at") == next.optLong("at")) at = i;
        }
        int start = at / 6 * 6;
        for (int i = 0; i < 6; i++) {
            JSONObject o = all.optJSONObject(start + i);
            if (o == null) continue;
            v.setTextViewText(NAMES[i], o.optString("name"));
            v.setTextViewText(TIMES[i], o.optString("hm"));
            v.setInt(CELLS[i], "setBackgroundResource", start + i == at ? R.drawable.w_cur : 0);
        }
        v.setTextViewText(R.id.w_city, prayer.optString("city"));
        Widgets.scheduleNext(c, PrayerWideWidget.class, next.optLong("at"));
        return v;
    }
}
