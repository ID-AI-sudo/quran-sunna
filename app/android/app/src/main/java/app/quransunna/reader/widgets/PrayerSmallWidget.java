package app.quransunna.reader.widgets;

import android.content.Context;
import android.os.SystemClock;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import org.json.JSONObject;

/** Следующий намаз и отсчёт до него. */
public class PrayerSmallWidget extends QsWidget {
    @Override
    RemoteViews render(Context c, JSONObject data) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_prayer_small);
        v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "/prayer"));
        JSONObject prayer = data.optJSONObject("prayer");
        JSONObject next = Widgets.nextPrayer(prayer);
        if (next == null) {
            v.setTextViewText(R.id.w_city, c.getString(R.string.w_prayer_small));
            v.setTextViewText(R.id.w_name, c.getString(R.string.w_open));
            v.setTextViewText(R.id.w_time, "");
            v.setChronometer(R.id.w_left, SystemClock.elapsedRealtime(), null, false);
            return v;
        }
        long at = next.optLong("at");
        v.setTextViewText(R.id.w_city, prayer.optString("city"));
        v.setTextViewText(R.id.w_name, next.optString("name"));
        v.setTextViewText(R.id.w_time, next.optString("hm"));
        v.setChronometerCountDown(R.id.w_left, true);
        v.setChronometer(R.id.w_left, SystemClock.elapsedRealtime() + (at - System.currentTimeMillis()), null, true);
        Widgets.scheduleNext(c, PrayerSmallWidget.class, at);
        return v;
    }
}
