package com.sassinsolutions.firstdown;

import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/** Saves the final-score picture in the app's cache so Android's share sheet can hand it to another app. */
@CapacitorPlugin(name = "PictureCache")
public class PictureCachePlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String data = call.getString("data");
        // The name is ours ("mia-gb-final.png"); anything that could leave the folder is refused.
        if (!name.matches("[a-z0-9-]{1,60}\\.png") || data == null) {
            call.reject("bad picture");
            return;
        }
        try {
            File dir = new File(getContext().getCacheDir(), "shared");
            if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("no cache folder");
            File file = new File(dir, name);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            JSObject result = new JSObject();
            result.put("uri", Uri.fromFile(file).toString());
            call.resolve(result);
        } catch (Exception e) {
            call.reject("couldn't save the picture", e);
        }
    }
}
