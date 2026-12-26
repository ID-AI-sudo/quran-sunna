package app.quransunna.reader;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FeedbackPlugin.class);
        registerPlugin(app.quransunna.reader.widgets.WidgetPlugin.class);
        super.onCreate(savedInstanceState);
        hideNavBar();
    }

    // Полноэкранный режим: нижняя панель Android («назад», «домой», «приложения») скрыта,
    // появляется на время свайпом от нижнего края и снова прячется.
    private void hideNavBar() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.navigationBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideNavBar(); // после диалогов, клавиатуры и возврата в приложение
    }
}
