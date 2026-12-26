package app.quransunna.reader.widgets;

import android.content.Context;
import android.widget.RemoteViews;
import app.quransunna.reader.R;
import org.json.JSONObject;

/** Сколько выученного ждёт повторения. */
public class ReviewWidget extends SimpleWidget {
    @Override
    RemoteViews render(Context c, JSONObject data) {
        JSONObject d = Widgets.ofToday(data.optJSONArray("review"));
        if (d == null) return card(c, R.string.w_review, c.getString(R.string.w_open), "", -1, "/hifz");
        int quran = d.optInt("quran"), hadith = d.optInt("hadith"), words = d.optInt("words");
        int all = quran + hadith + words;
        String route = quran > 0 ? "/hifz/quran/review" : hadith > 0 ? "/hifz/review" : words > 0 ? "/hifz/words" : "/hifz";
        if (all == 0) return card(c, R.string.w_review, c.getString(R.string.w_review_none), "", -1, route);
        return card(c, R.string.w_review, String.valueOf(all), c.getString(R.string.w_review_sub, quran, hadith, words), -1, route);
    }
}
