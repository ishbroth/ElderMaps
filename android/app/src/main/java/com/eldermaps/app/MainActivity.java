package com.eldermaps.app;

import android.media.AudioManager;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // the phone's volume buttons work the app's sounds (the fight's), and the volume bar shows, from the moment the app opens
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
    }
}
