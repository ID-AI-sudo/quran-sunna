package app.quransunna.reader.widgets;

import android.content.Context;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import java.util.Calendar;
import org.json.JSONObject;

/** Утренние или вечерние азкары по времени суток. */
public class AzkarWidget extends SimpleWidget {
    @Override
    RemoteViews render(Context c, JSONObject data) {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        boolean morning = hour >= 3 && hour < 15;
        int title = morning ? R.string.w_azkar_morning : R.string.w_azkar_evening;
        JSONObject a = data.optJSONObject("azkar");
        JSONObject part = a == null ? null : a.optJSONObject(morning ? "morning" : "evening");
        if (part == null) return card(c, title, c.getString(R.string.w_read), "", -1, "/azkar");
        int total = part.optInt("total");
        int done = Widgets.today().equals(a.optString("date")) ? part.optInt("done") : 0;
        String big = total > 0 && done >= total ? c.getString(R.string.w_read_done) : done + " / " + total;
        String sub = c.getString(done >= total ? R.string.w_azkar_again : R.string.w_azkar_go);
        return card(c, title, big, sub, total > 0 ? done * 100 / total : 0, part.optString("route", "/azkar"));
    }
}
