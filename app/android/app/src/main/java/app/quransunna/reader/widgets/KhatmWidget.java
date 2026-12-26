package app.quransunna.reader.widgets;

import android.content.Context;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import org.json.JSONObject;

/** Хатм по плану: сколько страниц осталось сегодня. */
public class KhatmWidget extends SimpleWidget {
    @Override
    RemoteViews render(Context c, JSONObject data) {
        JSONObject k = data.optJSONObject("khatm");
        if (k == null) return card(c, R.string.w_khatm, c.getString(R.string.w_khatm_none), c.getString(R.string.w_open), -1, "/khatm");
        if (k.optBoolean("finished")) return card(c, R.string.w_khatm, c.getString(R.string.w_khatm_done), "", 100, "/khatm");
        // наступил новый день, а приложение не открывали — показываем норму по плану
        boolean today = Widgets.today().equals(k.optString("date"));
        int quota = today ? k.optInt("quota") : k.optInt("rate");
        int read = today ? k.optInt("read") : 0;
        int left = Math.max(0, quota - read);
        String big = left == 0 ? c.getString(R.string.w_day_done) : c.getString(R.string.w_pages_left, left);
        String sub = c.getString(R.string.w_khatm_sub, k.optInt("left"));
        return card(c, R.string.w_khatm, big, sub, quota > 0 ? Math.min(100, read * 100 / quota) : 0, "/khatm");
    }
}
