package app.quransunna.reader.widgets;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import org.json.JSONObject;

/** Аят дня; кнопка в углу переключает на хадис дня и обратно. */
public class DailyWidget extends QsWidget {
    private static final String TOGGLE = "app.quransunna.reader.widgets.TOGGLE";

    @Override
    public void onReceive(Context c, Intent i) {
        if (TOGGLE.equals(i.getAction())) {
            Widgets.prefs(c).edit().putBoolean("hadith", !Widgets.prefs(c).getBoolean("hadith", false)).apply();
            Widgets.updateAll(c);
            return;
        }
        super.onReceive(c, i);
    }

    @Override
    RemoteViews render(Context c, JSONObject data) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_daily);
        boolean hadith = Widgets.prefs(c).getBoolean("hadith", false);
        Intent t = new Intent(c, DailyWidget.class).setAction(TOGGLE);
        v.setOnClickPendingIntent(R.id.w_switch, PendingIntent.getBroadcast(c, 0, t, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        v.setTextViewText(R.id.w_title, c.getString(hadith ? R.string.w_hadith_day : R.string.w_ayah_day));
        v.setTextViewText(R.id.w_switch, c.getString(hadith ? R.string.w_to_ayah : R.string.w_to_hadith));
        JSONObject day = Widgets.ofToday(data.optJSONArray("daily"));
        JSONObject item = day == null ? null : day.optJSONObject(hadith ? "hadith" : "ayah");
        if (item == null) {
            v.setViewVisibility(R.id.w_ar, View.GONE);
            v.setTextViewText(R.id.w_text, c.getString(R.string.w_open));
            v.setTextViewText(R.id.w_ref, "");
            v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, "/"));
            return v;
        }
        v.setViewVisibility(R.id.w_ar, hadith ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.w_ar, item.optString("ar"));
        v.setTextViewText(R.id.w_text, item.optString("tr"));
        v.setTextViewText(R.id.w_ref, item.optString("ref"));
        v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, item.optString("route", "/")));
        return v;
    }
}
