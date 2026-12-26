package app.quransunna.reader.widgets;

import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import app.quransunna.reader.R;

/** Общий вид «заголовок — крупная строка — пояснение — полоска». */
abstract class SimpleWidget extends QsWidget {
    /** progress: 0…100 или −1, если полоска не нужна */
    RemoteViews card(Context c, int title, String big, String sub, int progress, String route) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_simple);
        v.setTextViewText(R.id.w_title, c.getString(title));
        v.setTextViewText(R.id.w_big, big);
        v.setTextViewText(R.id.w_sub, sub);
        v.setViewVisibility(R.id.w_bar, progress < 0 ? View.GONE : View.VISIBLE);
        if (progress >= 0) v.setProgressBar(R.id.w_bar, 100, progress, false);
        v.setOnClickPendingIntent(R.id.w_root, Widgets.open(c, route));
        return v;
    }
}
