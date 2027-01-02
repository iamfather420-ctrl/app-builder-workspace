package com.uarefake.solvex;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.media.MediaPlayer;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int REQUEST_ATTACHMENTS = 401;
    private static final int MAX_FILES = 3;
    private static final int MAX_FILE_BYTES = 512 * 1024;
    private static final int MAX_TOTAL_FILE_BYTES = 600 * 1024;
    private static final int OIDC_PORT = 49152;
    private static final String API = BuildConfig.SOLVEX_API_BASE_URL;
    private static final int BG = 0xff090f1b;
    private static final int PANEL = 0xff142033;
    private static final int FG = 0xfff0f4fa;
    private static final int MUTED = 0xffa5b2c5;
    private static final int ACCENT = 0xff7ce7c3;

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private DraftStore drafts;
    private TokenVault vault;
    private volatile String sessionToken;
    private volatile String verifiedDaisyToken;
    private String activeDraftId = "";
    private boolean online;
    private TextView statusView;
    private TextView authView;
    private TextView attachmentView;
    private TextView jobView;
    private TextView daisyView;
    private DaisyNativeGuide daisyNativeGuide;
    private TextView marketplaceView;
    private MediaPlayer daisyPlayer;
    private DaisyVoiceWebView daisyVoiceWebView;
    private volatile boolean daisyVoiceReady;
    private String pendingDaisyUtterance = "";
    private boolean guideSpeechPending;
    private LinearLayout draftList;
    private EditText titleField;
    private EditText industryField;
    private EditText descriptionField;
    private EditText constraintsField;
    private EditText outcomeField;
    private final ArrayList<DraftStore.Attachment> attachments = new ArrayList<>();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        drafts = new DraftStore(this);
        vault = new TokenVault(this);
        buildInterface();
        refreshNetworkState();
        sessionToken = vault.load();
        if (sessionToken != null) {
            setStatus("Checking the saved SOLVEX tenant session…");
            io.execute(() -> verifySession(sessionToken));
        } else {
            setAuth("Signed out · tenant verification required");
        }
        renderDrafts();
    }

    private void buildInterface() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(18), dp(22), dp(18), dp(28));
        root.setBackgroundColor(BG);
        scroll.addView(root);
        android.widget.FrameLayout daisyFrame = new android.widget.FrameLayout(this);
        daisyFrame.addView(scroll, new android.widget.FrameLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(daisyFrame);
        daisyNativeGuide = new DaisyNativeGuide(this, scroll, daisyFrame);

        TextView eyebrow = label("SOLVEX · NATIVE MOBILE TERMINAL", 12, ACCENT);
        root.addView(eyebrow);
        TextView heading = label("Problem intake", 28, FG);
        heading.setPadding(0, dp(8), 0, dp(4));
        root.addView(heading);
        TextView intro = label("Local-first problem capture. SOLVEX processing starts only after a verified tenant sign-in and an online customer-trial request.", 14, MUTED);
        root.addView(intro);
        root.addView(daisyNativeGuide.card(() -> openSurface("https://uarefake.space/#daisy-assistant")),
                margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 16, 0, 4));

        authView = label("Checking tenant session…", 13, MUTED);
        authView.setPadding(dp(12), dp(12), dp(12), dp(12));
        authView.setBackgroundColor(PANEL);
        root.addView(authView, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 16, 0, 8));
        Button signIn = button("Sign in with SOLVEX");
        Button daisySignIn = signIn;
        signIn.setOnClickListener(v -> beginSignIn());
        root.addView(signIn);
        Button signOut = button("Sign out");
        signOut.setOnClickListener(v -> signOut());
        root.addView(signOut, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 6, 0, 10));

        statusView = label("Checking network…", 13, MUTED);
        statusView.setContentDescription("solvex-status");
        statusView.setPadding(dp(12), dp(10), dp(12), dp(10));
        statusView.setBackgroundColor(PANEL);
        root.addView(statusView, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 0, 0, 16));

        root.addView(label("PROBLEM DETAILS", 12, ACCENT), margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 4, 0, 8));
        titleField = field("Short problem title", false, 1);
        industryField = field("Industry or business area", false, 1);
        descriptionField = field("Describe the situation, affected systems and impact", true, 5);
        constraintsField = field("Constraints and requirements · one per line", true, 4);
        outcomeField = field("Desired outcome (optional)", true, 3);
        root.addView(titleField);
        root.addView(industryField, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        root.addView(descriptionField, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        root.addView(constraintsField, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        root.addView(outcomeField, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("SUPPORTING DOCUMENTS · UP TO 3 FILES / 600 KiB TOTAL", 12, ACCENT),
                margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 18, 0, 6));
        attachmentView = label("No files attached. PDFs, PNG/JPEG images, JSON and plain text are accepted.", 12, MUTED);
        root.addView(attachmentView);
        Button attach = button("Attach supporting documents");
        attach.setOnClickListener(v -> chooseFiles());
        root.addView(attach, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        Button save = button("Save draft on this device");
        save.setOnClickListener(v -> saveDraftFromForm());
        root.addView(save, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 14, 0, 0));
        addDaisyIntakeSteps(daisySignIn, save);
        Button submit = button("Submit to SOLVEX / queue if offline");
        submit.setBackgroundTintList(ColorStateList.valueOf(ACCENT));
        submit.setTextColor(BG);
        submit.setOnClickListener(v -> submitCurrentDraft());
        root.addView(submit, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        Button sync = button("Sync queued drafts");
        sync.setOnClickListener(v -> syncQueuedDrafts());
        root.addView(sync, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("JOB READBACK", 12, ACCENT), margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 20, 0, 6));
        jobView = label("No active job selected.", 12, MUTED);
        root.addView(jobView);
        Button refresh = button("Refresh selected job status");
        refresh.setOnClickListener(v -> refreshSelectedJob());
        root.addView(refresh, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("FILE TRANSFER", 12, ACCENT), margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 20, 0, 6));
        Button shareDraft = button("Share draft via Android / Bluetooth");
        shareDraft.setOnClickListener(v -> shareCurrentDraft());
        root.addView(shareDraft);
        Button shareAttachment = button("Share latest attachment via Android / Bluetooth");
        shareAttachment.setOnClickListener(v -> shareLatestAttachment());
        root.addView(shareAttachment, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("VERIFIED SOLVEX MARKETPLACE", 12, ACCENT),
                margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 22, 0, 8));
        marketplaceView = label("Catalog has not been loaded. Only backend-published products with valid artifact and evidence digests are displayed.", 12, MUTED);
        root.addView(marketplaceView);
        Button refreshCatalog = button("Load / refresh verified catalog");
        refreshCatalog.setOnClickListener(v -> loadMarketplaceCatalog());
        root.addView(refreshCatalog, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("CONNECTED SOLVEX SURFACES", 12, ACCENT),
                margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 22, 0, 8));
        Button terminal = button("Open full SOLVEX workspace");
        terminal.setOnClickListener(v -> openSurface("https://uarefake.space/"));
        root.addView(terminal);
        daisyView = label(DaisyAvailabilityPolicy.statusText(), 12, MUTED);
        daisyView.setPadding(dp(12), dp(10), dp(12), dp(10));
        daisyView.setBackgroundColor(PANEL);
        root.addView(daisyView, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        Button daisyVoice = button("Play Daisy canonical voice");
        daisyVoice.setOnClickListener(v -> playCanonicalDaisyVoice());
        root.addView(daisyVoice, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        Button business = button("Open business marketplace");
        business.setOnClickListener(v -> openSurface("https://uarefake.com/#marketplace"));
        root.addView(business, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));
        daisyNativeGuide.add("Submit problem", submit,
                "Submit only when you are ready. The submit button queues the problem when you are offline or sends it to SOLVEX. Daisy's guide never submits a problem for you.");
        daisyNativeGuide.add("Job status and receipts", jobView,
                "Select a saved job and refresh its status to read the state returned by SOLVEX. A local draft or preview is not an execution receipt.");
        daisyNativeGuide.add("File transfer", shareDraft,
                "Use Android's share sheet to send a draft or attachment to another app or device that you choose.");
        daisyNativeGuide.add("Marketplace", marketplaceView,
                "Load the verified catalog to see products published by SOLVEX. Products that fail the publication checks are not displayed.");
        daisyNativeGuide.setSpeaker(this::speakDaisyGuide);

        Button privacy = button("Privacy policy");
        privacy.setContentDescription("solvex-privacy-policy");
        privacy.setOnClickListener(v -> openSurface(BuildConfig.PRIVACY_POLICY_URL));
        root.addView(privacy, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 8, 0, 0));

        root.addView(label("SAVED ON THIS DEVICE", 12, ACCENT), margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 22, 0, 8));
        draftList = new LinearLayout(this);
        draftList.setOrientation(LinearLayout.VERTICAL);
        root.addView(draftList);

        TextView safety = label("Offline mode stores drafts and attachments locally; it does not execute the SOLVEX engine offline. Bluetooth transfer uses Android's user-approved share sheet. This app does not root the device, flash firmware, change bootloader state or replace Android OS components.", 11, MUTED);
        safety.setPadding(0, dp(20), 0, 0);
        root.addView(safety);

        daisyVoiceWebView = new DaisyVoiceWebView(this, API, new DaisyVoiceWebView.Listener() {
            @Override public void onReady(String metadataJson) {
                try {
                    JSONObject metadata = new JSONObject(metadataJson);
                    String failure = DaisyVoicePolicy.validateProfile(true, metadata.optString("provider", ""), metadata.optString("voiceId", ""), "");
                    if (failure != null) throw new IllegalStateException(failure);
                    daisyVoiceReady = true;
                    daisyView.setText("Daisy · Supertonic 3 F4 · local ONNX client ready");
                    if (!pendingDaisyUtterance.isEmpty()) {
                        String pending = pendingDaisyUtterance;
                        if (guideSpeechPending && !daisyVoiceAuthorized()) {
                            pendingDaisyUtterance = "";
                            guideSpeechPending = false;
                            return;
                        }
                        pendingDaisyUtterance = "";
                        daisyVoiceWebView.speak(pending);
                    }
                } catch (Exception error) {
                    daisyVoiceReady = false;
                    setStatus("Daisy voice unavailable: " + safeMessage(error) + ". No Android TTS fallback.");
                }
            }

            @Override public void onAudioReady(String audioBase64, String metadataJson) {
                io.execute(() -> {
                    try {
                        if (audioBase64 == null || audioBase64.length() > 5_500_000) throw new IllegalStateException("Daisy voice audio exceeded the mobile safety limit.");
                        JSONObject metadata = new JSONObject(metadataJson);
                        String failure = DaisyVoicePolicy.validateSpeak(
                                metadata.optBoolean("ok", false),
                                metadata.optString("provider", ""),
                                metadata.optString("voiceId", ""),
                                metadata.isNull("fallbackVoice") ? null : metadata.optString("fallbackVoice", ""),
                                audioBase64,
                                metadata.optString("code", ""),
                                metadata.optString("message", "")
                        );
                        if (failure != null) throw new IllegalStateException(failure);
                        if (!DaisyVoicePolicy.PROFILE_ID.equals(metadata.optString("profileId", "")) || metadata.optInt("sampleRateHz", 0) <= 0) {
                            throw new IllegalStateException("Daisy F4 audio metadata did not match the canonical profile.");
                        }
                        File wav = DaisyVoiceClient.writeWav(getCacheDir(), audioBase64);
                        runOnUiThread(() -> {
                            try {
                                if (isDestroyed()) return;
                                if (guideSpeechPending && !daisyVoiceAuthorized()) {
                                    setStatus("Daisy voice stopped because the verified session is no longer available.");
                                    return;
                                }
                                releaseDaisyPlayer();
                                daisyPlayer = DaisyVoiceClient.play(wav);
                                setStatus("Playing canonical Daisy voice · Supertonic 3 F4 · on-device ONNX.");
                            } catch (Exception error) {
                                setStatus("Daisy voice playback failed: " + safeMessage(error) + ". Android TTS is not used.");
                            }
                        });
                    } catch (Exception error) {
                        runOnUiThread(() -> setStatus("Daisy voice failed: " + safeMessage(error) + ". Android TTS is not used."));
                    }
                });
            }

            @Override public void onError(String message) {
                daisyVoiceReady = false;
                daisyView.setText("Daisy · canonical F4 voice unavailable · no fallback");
                setStatus("Daisy voice failed: " + safeMessage(new IllegalStateException(message)) + ". Android TTS is not used.");
            }
        });
        root.addView(daisyVoiceWebView.view(), new LinearLayout.LayoutParams(1, 1));
    }

    private void addDaisyIntakeSteps(Button signIn, Button save) {
        daisyNativeGuide.add("Sign in", signIn,
                "Sign in with your verified SOLVEX account to use tenant processing and Daisy's AI conversation. You can save a draft on this device before signing in.");
        daisyNativeGuide.add("Problem title", titleField,
                "Enter a short title for the business problem you need to solve.");
        daisyNativeGuide.add("Industry", industryField,
                "Enter the industry for your problem, such as manufacturing or logistics.");
        daisyNativeGuide.add("Problem description", descriptionField,
                "Describe the situation, the affected systems, and the impact of the problem.");
        daisyNativeGuide.add("Constraints", constraintsField,
                "Add any constraints and requirements, such as budget or compliance.");
        daisyNativeGuide.add("Expected outcome", outcomeField,
                "Describe the result you expect from a solution.");
        daisyNativeGuide.add("Supporting documents", attachmentView,
                "Attach up to three PDF, PNG, JPEG, JSON, or plain text files, with 600 KiB total. Each file can be up to 512 KiB. Choosing a file does not submit the problem.");
        daisyNativeGuide.add("Save draft", save,
                "Review your entries. You can save a draft on this device, or explicitly submit the problem. This guide does not submit or execute anything.");
    }

    private TextView label(String text, int size, int color) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    private EditText field(String hint, boolean multiline, int minLines) {
        EditText view = new EditText(this);
        view.setHint(hint);
        view.setTextColor(FG);
        view.setHintTextColor(MUTED);
        view.setTextSize(14);
        view.setPadding(dp(12), dp(10), dp(12), dp(10));
        view.setBackgroundTintList(ColorStateList.valueOf(0xff42536b));
        view.setBackgroundColor(PANEL);
        view.setMinLines(minLines);
        view.setSingleLine(!multiline);
        if (multiline) {
            view.setGravity(android.view.Gravity.TOP | android.view.Gravity.START);
            view.setInputType(android.text.InputType.TYPE_CLASS_TEXT |
                    android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE |
                    android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        } else {
            view.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
            view.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        }
        return view;
    }

    private Button button(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setAllCaps(false);
        button.setTextSize(14);
        button.setTextColor(FG);
        button.setBackgroundTintList(ColorStateList.valueOf(0xff26374f));
        return button;
    }

    private LinearLayout.LayoutParams margin(int width, int height, int left, int top, int right, int bottom) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(width, height);
        params.setMargins(left == 0 ? 0 : dp(left), dp(top), right == 0 ? 0 : dp(right), dp(bottom));
        return params;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void setStatus(String message) {
        runOnUiThread(() -> statusView.setText((online ? "ONLINE · " : "OFFLINE · ") + message));
    }

    private void setAuth(String message) {
        runOnUiThread(() -> authView.setText(message));
    }

    private void refreshNetworkState() {
        online = isNetworkAvailable();
        if (statusView != null) {
            statusView.setText((online ? "ONLINE" : "OFFLINE") +
                    (online ? " · SOLVEX API reachable when authenticated" : " · drafts remain available locally"));
        }
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager manager = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            Network network = manager.getActiveNetwork();
            if (network == null) return false;
            NetworkCapabilities capabilities = manager.getNetworkCapabilities(network);
            return capabilities != null && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception error) {
            return false;
        }
    }

    @Override protected void onResume() {
        super.onResume();
        refreshNetworkState();
    }

    private void beginSignIn() {
        if (!isNetworkAvailable()) {
            setStatus("Connect to the internet before tenant sign-in. Offline drafts remain available.");
            return;
        }
        setStatus("Starting verified OIDC sign-in with PKCE…");
        io.execute(() -> {
            ServerSocket server = null;
            try {
                JSONObject config = requestJson("/api/mobile-auth/config", "GET", null, null);
                String authorizationEndpoint = config.getString("authorization_endpoint");
                String clientId = config.getString("client_id");
                String scope = config.getString("scope");
                String resource = config.getString("resource");
                String redirectUri = config.optString("redirect_uri", "");
                Uri redirect = Uri.parse(redirectUri);
                if (!"http".equals(redirect.getScheme()) || !"127.0.0.1".equals(redirect.getHost()) ||
                        redirect.getPort() != OIDC_PORT || !"/callback".equals(redirect.getPath())) {
                    throw new IllegalStateException("Native OIDC loopback redirect is not configured on the SOLVEX API.");
                }
                String verifier = PkceUtil.randomToken(32);
                String state = PkceUtil.randomToken(32);
                String nonce = PkceUtil.randomToken(32);
                String challenge = PkceUtil.challenge(verifier);

                server = new ServerSocket();
                server.setReuseAddress(true);
                server.bind(new java.net.InetSocketAddress(InetAddress.getByName("127.0.0.1"), OIDC_PORT), 1);
                server.setSoTimeout(180_000);
                ServerSocket callbackServer = server;
                new Thread(() -> acceptOidcCallback(callbackServer, verifier, state, nonce, redirectUri), "solvex-oidc-loopback").start();

                Uri authorization = Uri.parse(authorizationEndpoint).buildUpon()
                        .appendQueryParameter("client_id", clientId)
                        .appendQueryParameter("redirect_uri", redirectUri)
                        .appendQueryParameter("response_type", "code")
                        .appendQueryParameter("scope", scope)
                        .appendQueryParameter("resource", resource)
                        .appendQueryParameter("code_challenge", challenge)
                        .appendQueryParameter("code_challenge_method", "S256")
                        .appendQueryParameter("state", state)
                        .appendQueryParameter("nonce", nonce)
                        .build();
                runOnUiThread(() -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, authorization));
                    } catch (Exception error) {
                        setStatus("No browser is available for secure sign-in.");
                    }
                });
            } catch (Exception error) {
                if (server != null) try { server.close(); } catch (Exception ignored) {}
                setStatus("Sign-in could not start: " + safeMessage(error));
            }
        });
    }

    private void acceptOidcCallback(ServerSocket server, String verifier, String expectedState, String nonce, String redirectUri) {
        try (ServerSocket listener = server; Socket socket = listener.accept()) {
            socket.setSoTimeout(15_000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII));
            String requestLine = reader.readLine();
            String line;
            while ((line = reader.readLine()) != null && !line.isEmpty()) { }
            String[] requestParts = requestLine == null ? new String[0] : requestLine.split(" ");
            if (requestParts.length < 2 || !requestParts[0].equals("GET") || !requestParts[1].startsWith("/callback?")) {
                writeBrowserResponse(socket, "Sign-in callback was not recognized.");
                return;
            }
            String target = requestParts[1];
            Uri callback = Uri.parse("http://127.0.0.1" + target);
            String state = callback.getQueryParameter("state");
            String code = callback.getQueryParameter("code");
            String providerError = callback.getQueryParameter("error");
            if (providerError != null) {
                writeBrowserResponse(socket, "The identity provider declined sign-in. Return to SOLVEX and try again.");
                setStatus("Identity provider returned: " + providerError);
                return;
            }
            if (code == null || state == null || !PkceUtil.constantTimeEquals(state, expectedState)) {
                writeBrowserResponse(socket, "Sign-in state could not be verified. Close this page and retry.");
                setStatus("OIDC state validation failed. No session was saved.");
                return;
            }
            writeBrowserResponse(socket, "SOLVEX sign-in received. Tap Return to SOLVEX to continue.");
            JSONObject exchange = new JSONObject();
            exchange.put("code", code);
            exchange.put("code_verifier", verifier);
            exchange.put("redirect_uri", redirectUri);
            exchange.put("state", expectedState);
            exchange.put("nonce", nonce);
            JSONObject result = requestJson("/api/mobile-auth/token-exchange", "POST", null, exchange);
            String token = result.optString("token", "");
            if (!token.matches("[a-f0-9]{64}")) throw new IllegalStateException("SOLVEX did not return a valid tenant session.");
            JSONObject session = requestJson("/api/auth/tenant-session", "GET", token, null);
            JSONObject user = session.optJSONObject("user");
            JSONObject tenant = session.optJSONObject("tenant");
            if (user == null || tenant == null || !user.optString("id").equals(tenant.optString("user_id"))
                    || tenant.optString("tenant_id").isEmpty() || tenant.optString("role").isEmpty()) {
                throw new IllegalStateException("SOLVEX did not confirm an active tenant membership.");
            }
            vault.save(token);
            sessionToken = token;
            String email = user.optString("email", "Verified SOLVEX account");
            String role = tenant.optString("role");
            setAuth("SIGNED IN · " + email + " · " + role);
            setStatus("Tenant session verified. Problem submission is available.");
        } catch (Exception error) {
            setStatus("Sign-in was not confirmed: " + safeMessage(error));
        }
    }

    private void writeBrowserResponse(Socket socket, String message) {
        try {
            String html = "<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'>" +
                    "<body style='font:16px sans-serif;background:#090f1b;color:#f0f4fa;padding:32px'>" +
                    "<h2>SOLVEX Mobile</h2><p>" + message + "</p>" +
                    "<a style='display:inline-block;padding:14px;background:#7ce7c3;color:#090f1b;border-radius:8px' href='solvex://auth/complete'>Return to SOLVEX</a></body>";
            byte[] body = html.getBytes(StandardCharsets.UTF_8);
            OutputStream out = socket.getOutputStream();
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " +
                    body.length + "\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(body);
            out.flush();
        } catch (Exception ignored) { }
    }

    private void verifySession(String token) {
        try {
            JSONObject session = requestJson("/api/auth/tenant-session", "GET", token, null);
            JSONObject user = session.optJSONObject("user");
            JSONObject tenant = session.optJSONObject("tenant");
            if (user == null || tenant == null || !user.optString("id").equals(tenant.optString("user_id"))
                    || tenant.optString("tenant_id").isEmpty() || tenant.optString("role").isEmpty()) {
                throw new IllegalStateException("Tenant membership is not active.");
            }
            sessionToken = token;
            verifiedDaisyToken = token;
            setAuth("SIGNED IN · " + user.optString("email", "Verified account") + " · " + tenant.optString("role"));
            setStatus("Tenant session verified.");
        } catch (Exception error) {
            vault.clear();
            sessionToken = null;
            verifiedDaisyToken = null;
            setAuth("Signed out · " + safeMessage(error));
        }
    }

    private void signOut() {
        String token = sessionToken;
        verifiedDaisyToken = null;
        io.execute(() -> {
            try {
                if (token != null) requestJson("/api/mobile-auth/logout", "POST", token, new JSONObject());
            } catch (Exception ignored) { }
            vault.clear();
            sessionToken = null;
            setAuth("Signed out · local session cleared");
            setStatus("Local SOLVEX session cleared.");
        });
    }

    private JSONObject requestJson(String path, String method, String token, JSONObject body) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(API + path).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(12_000);
        connection.setReadTimeout(30_000);
        connection.setUseCaches(false);
        connection.setRequestProperty("Accept", "application/json");
        if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
        if (body != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
        }
        int code = connection.getResponseCode();
        String response = readResponse(connection, code);
        connection.disconnect();
        JSONObject payload = response.isEmpty() ? new JSONObject() : new JSONObject(response);
        if (code < 200 || code >= 300) {
            String message = payload.optString("message", payload.optString("state", "SOLVEX API request failed (" + code + ")."));
            throw new ApiException(code, message, payload);
        }
        return payload;
    }

    private String readResponse(HttpURLConnection connection, int code) throws Exception {
        InputStream stream = code >= 400 ? connection.getErrorStream() : connection.getInputStream();
        if (stream == null) return "";
        try (InputStream input = stream; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
                if (output.size() > 2 * 1024 * 1024) throw new IllegalStateException("SOLVEX response exceeded the mobile limit.");
            }
            return output.toString("UTF-8");
        }
    }

    private DraftStore.Draft saveDraftFromForm() {
        DraftStore.Draft draft = activeDraftId.isEmpty() ? new DraftStore.Draft() : drafts.get(activeDraftId);
        if (draft == null) draft = new DraftStore.Draft();
        draft.title = titleField.getText().toString().trim();
        draft.industry = industryField.getText().toString().trim();
        draft.description = descriptionField.getText().toString().trim();
        draft.expectedOutcome = outcomeField.getText().toString().trim();
        draft.constraintsJson = constraintsToJson(constraintsField.getText().toString()).toString();
        draft.attachments.clear();
        draft.attachments.addAll(attachments);
        // Saving is a local-only action. Queueing happens only when the user explicitly submits.
        draft.status = DraftStatusPolicy.afterManualSave(draft.status);
        drafts.save(draft);
        activeDraftId = draft.id;
        renderDrafts();
        setStatus("Local draft saved. No submission or engine execution was started.");
        return draft;
    }

    private JSONArray constraintsToJson(String value) {
        JSONArray array = new JSONArray();
        for (String line : value.split("\\r?\n")) {
            String constraint = line.trim();
            if (!constraint.isEmpty()) array.put(constraint);
        }
        return array;
    }

    private void submitCurrentDraft() {
        ArrayList<String> constraints = new ArrayList<>();
        JSONArray constraintArray = constraintsToJson(constraintsField.getText().toString());
        for (int i = 0; i < constraintArray.length(); i++) {
            constraints.add(constraintArray.optString(i));
        }
        ArrayList<Long> attachmentSizes = new ArrayList<>();
        for (DraftStore.Attachment attachment : attachments) {
            File file = new File(attachment.path);
            if (!file.isFile() || file.length() != attachment.sizeBytes) {
                setStatus("A supporting document is missing or changed. Remove it and attach it again.");
                return;
            }
            attachmentSizes.add(file.length());
        }
        String validation = ProblemIntakePolicy.validate(
                titleField.getText().toString(),
                industryField.getText().toString(),
                descriptionField.getText().toString(),
                constraints,
                outcomeField.getText().toString(),
                attachmentSizes
        );
        if (validation == null) {
            validation = ProblemIntakePolicy.validateConstraintsJsonBytes(
                    constraintArray.toString().getBytes(StandardCharsets.UTF_8).length);
        }
        if (validation != null) {
            setStatus(validation + " You can still save an incomplete local draft.");
            return;
        }
        DraftStore.Draft draft = saveDraftFromForm();
        draft.status = "QUEUED";
        drafts.save(draft);
        if (!isNetworkAvailable()) {
            drafts.updateState(draft.id, "QUEUED_OFFLINE", draft.problemId, draft.jobId);
            setStatus("Saved locally. Connect to submit; no engine execution occurs offline.");
            renderDrafts();
            return;
        }
        if (sessionToken == null) {
            drafts.updateState(draft.id, "WAITING_FOR_SIGN_IN", draft.problemId, draft.jobId);
            setStatus("Draft saved locally. Sign in with the verified tenant account before submission.");
            renderDrafts();
            return;
        }
        io.execute(() -> syncOneDraft(draft.id));
    }

    private void syncQueuedDrafts() {
        if (!isNetworkAvailable() || sessionToken == null) {
            setStatus("Connect and sign in before syncing queued drafts.");
            return;
        }
        io.execute(() -> {
            for (DraftStore.Draft draft : drafts.list()) {
                if (DraftStatusPolicy.shouldSync(draft.status)) {
                    syncOneDraft(draft.id);
                }
            }
        });
    }

    private void syncOneDraft(String id) {
        DraftStore.Draft draft = drafts.get(id);
        if (draft == null) return;
        try {
            String problemId = draft.problemId;
            if (problemId.isEmpty()) {
                JSONObject created = createProblem(draft);
                JSONObject problem = created.optJSONObject("problem");
                problemId = problem == null ? "" : problem.optString("id", problem.optString("problem_id", ""));
                if (problemId.isEmpty()) throw new IllegalStateException("SOLVEX did not return a persisted problem ID.");
                drafts.updateState(draft.id, "PROBLEM_PERSISTED", problemId, "");
                draft.problemId = problemId;
            }
            draft.problemId = problemId;
            final String persistedProblemId = problemId;
            if (draft.jobId.isEmpty()) {
                JSONObject trial = requestJson("/api/enterprise/problems/" + persistedProblemId + "/customer-trial",
                        "POST", sessionToken, new JSONObject());
                String jobId = trial.optString("job_id", "");
                String state = trial.optString("state", "CUSTOMER_TRIAL_RESPONSE");
                if (!jobId.isEmpty()) {
                    drafts.updateState(draft.id, "TRIAL_RUNNING", persistedProblemId, jobId);
                    runOnUiThread(() -> jobView.setText("Problem: " + persistedProblemId + "\nJob: " + jobId + "\nState: " + state));
                    setStatus("SOLVEX accepted the bounded customer trial. Refresh for persisted job status.");
                } else {
                    drafts.updateState(draft.id, "TRIAL_BLOCKED", problemId, "");
                    setStatus("Problem persisted, but the customer trial was not started: " + state);
                }
            } else {
                drafts.updateState(draft.id, "TRIAL_RUNNING", problemId, draft.jobId);
                setStatus("Problem is already linked to job " + draft.jobId + ".");
            }
        } catch (Exception error) {
            boolean unauthorized = error instanceof ApiException &&
                    (((ApiException) error).status == 401 || ((ApiException) error).status == 403);
            boolean transientFailure = !(error instanceof ApiException) || ((ApiException) error).status >= 500;
            String status = DraftStatusPolicy.afterSyncFailure(!draft.problemId.isEmpty(), unauthorized, transientFailure);
            drafts.updateState(draft.id, status, draft.problemId, draft.jobId);
            setStatus("SOLVEX did not confirm the requested step: " + safeMessage(error) +
                    ("QUEUED_RETRY".equals(status) ? " The draft remains retryable from Sync queued drafts." : ""));
        } finally {
            runOnUiThread(this::renderDrafts);
        }
    }

    private JSONObject createProblem(DraftStore.Draft draft) throws Exception {
        String boundary = "SOLVEX-" + UUID.randomUUID().toString().replace("-", "");
        HttpURLConnection connection = (HttpURLConnection) new URL(API + "/api/enterprise/problems").openConnection();
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(45_000);
        connection.setDoOutput(true);
        connection.setUseCaches(false);
        connection.setRequestProperty("Authorization", "Bearer " + sessionToken);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
        connection.setChunkedStreamingMode(8192);
        try (DataOutputStream out = new DataOutputStream(connection.getOutputStream())) {
            writeField(out, boundary, "title", draft.title);
            writeField(out, boundary, "industry", draft.industry);
            writeField(out, boundary, "description", draft.description);
            writeField(out, boundary, "constraints", draft.constraintsJson);
            if (!draft.expectedOutcome.isEmpty()) writeField(out, boundary, "expected_outcome", draft.expectedOutcome);
            for (DraftStore.Attachment attachment : draft.attachments) {
                File file = new File(attachment.path);
                if (!file.isFile() || file.length() > MAX_FILE_BYTES) throw new IllegalStateException("An attached file is missing or exceeds 512 KiB.");
                out.writeBytes("--" + boundary + "\r\n");
                out.writeBytes("Content-Disposition: form-data; name=\"" + ProblemIntakePolicy.DOCUMENT_MULTIPART_FIELD + "\"; filename=\"" + safeFileName(attachment.fileName) + "\"\r\n");
                out.writeBytes("Content-Type: " + attachment.contentType + "\r\n\r\n");
                try (FileInputStream input = new FileInputStream(file)) {
                    byte[] buffer = new byte[8192];
                    int count;
                    while ((count = input.read(buffer)) != -1) out.write(buffer, 0, count);
                }
                out.writeBytes("\r\n");
            }
            out.writeBytes("--" + boundary + "--\r\n");
            out.flush();
        }
        int code = connection.getResponseCode();
        String response = readResponse(connection, code);
        connection.disconnect();
        JSONObject payload = response.isEmpty() ? new JSONObject() : new JSONObject(response);
        if (code < 200 || code >= 300) {
            throw new ApiException(code, payload.optString("message", payload.optString("state", "Problem persistence failed (" + code + ").")), payload);
        }
        return payload;
    }

    private void writeField(DataOutputStream out, String boundary, String name, String value) throws Exception {
        out.writeBytes("--" + boundary + "\r\n");
        out.writeBytes("Content-Disposition: form-data; name=\"" + name + "\"\r\n");
        out.writeBytes("Content-Type: text/plain; charset=utf-8\r\n\r\n");
        out.write(value.getBytes(StandardCharsets.UTF_8));
        out.writeBytes("\r\n");
    }

    private void chooseFiles() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(intent, REQUEST_ATTACHMENTS);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_ATTACHMENTS || resultCode != RESULT_OK || data == null) return;
        ArrayList<Uri> selected = new ArrayList<>();
        if (data.getClipData() != null) {
            for (int i = 0; i < data.getClipData().getItemCount(); i++) selected.add(data.getClipData().getItemAt(i).getUri());
        } else if (data.getData() != null) selected.add(data.getData());
        int currentTotal = 0;
        for (DraftStore.Attachment item : attachments) currentTotal += (int) item.sizeBytes;
        for (Uri uri : selected) {
            if (attachments.size() >= MAX_FILES) break;
            try {
                DraftStore.Attachment item = copyAttachment(uri);
                if (currentTotal + item.sizeBytes > MAX_TOTAL_FILE_BYTES) {
                    new File(item.path).delete();
                    setStatus("Combined supporting documents cannot exceed 600 KiB.");
                    break;
                }
                attachments.add(item);
                currentTotal += (int) item.sizeBytes;
            } catch (Exception error) {
                setStatus("File was not attached: " + safeMessage(error));
            }
        }
        updateAttachmentLabel();
    }

    private DraftStore.Attachment copyAttachment(Uri uri) throws Exception {
        String name = displayName(uri);
        String contentType = detectContentType(uri, name);
        File directory = new File(getFilesDir(), "attachments");
        if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Could not create local attachment storage.");
        File destination = new File(directory, UUID.randomUUID().toString() + "_" + safeFileName(name));
        long size = 0;
        try (InputStream input = getContentResolver().openInputStream(uri);
             FileOutputStream output = new FileOutputStream(destination)) {
            if (input == null) throw new IllegalStateException("The selected file could not be opened.");
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                size += count;
                if (size > MAX_FILE_BYTES) throw new IllegalStateException("Each supporting document must be 512 KiB or smaller.");
                output.write(buffer, 0, count);
            }
        } catch (Exception error) {
            destination.delete();
            throw error;
        }
        if (size == 0) { destination.delete(); throw new IllegalStateException("Empty files cannot be attached."); }
        return new DraftStore.Attachment(name, destination.getAbsolutePath(), contentType, size);
    }

    private String detectContentType(Uri uri, String name) throws Exception {
        byte[] head = new byte[8];
        int count;
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            if (input == null) throw new IllegalStateException("Cannot inspect the selected file.");
            count = 0;
            int read;
            while (count < head.length && (read = input.read(head, count, head.length - count)) != -1) {
                count += read;
            }
        }
        String lower = name.toLowerCase(Locale.ROOT);
        if (count >= 5 && new String(head, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) {
            if (!lower.endsWith(".pdf")) throw new IllegalArgumentException("PDF content must use a .pdf filename.");
            return "application/pdf";
        }
        if (count >= 8 && (head[0] & 255) == 137 && head[1] == 80 && head[2] == 78 &&
                head[3] == 71 && head[4] == 13 && head[5] == 10 && head[6] == 26 && head[7] == 10) {
            if (!lower.endsWith(".png")) throw new IllegalArgumentException("PNG content must use a .png filename.");
            return "image/png";
        }
        if (count >= 3 && (head[0] & 255) == 255 && (head[1] & 255) == 216 && (head[2] & 255) == 255) {
            if (!lower.endsWith(".jpg") && !lower.endsWith(".jpeg")) throw new IllegalArgumentException("JPEG content must use a .jpg or .jpeg filename.");
            return "image/jpeg";
        }
        if (lower.endsWith(".json") || lower.endsWith(".txt")) {
            byte[] bytes;
            try (InputStream input = getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                if (input == null) throw new IllegalStateException("Cannot inspect the selected text file.");
                byte[] buffer = new byte[8192];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    output.write(buffer, 0, read);
                    if (output.size() > MAX_FILE_BYTES) throw new IllegalArgumentException("Each supporting document must be 512 KiB or smaller.");
                }
                bytes = output.toByteArray();
            }
            String text = new String(bytes, StandardCharsets.UTF_8);
            if (text.indexOf(0) >= 0) throw new IllegalArgumentException("Text documents cannot contain NUL bytes.");
            if (!java.util.Arrays.equals(text.getBytes(StandardCharsets.UTF_8), bytes)) {
                throw new IllegalArgumentException("Text documents must be valid UTF-8.");
            }
            boolean validJson = false;
            try {
                org.json.JSONTokener tokener = new org.json.JSONTokener(text);
                tokener.nextValue();
                validJson = tokener.nextClean() == 0;
            } catch (Exception ignored) { }
            if (lower.endsWith(".json")) {
                if (!validJson) throw new IllegalArgumentException("A .json document must contain valid JSON.");
                return "application/json";
            }
            if (validJson) throw new IllegalArgumentException("JSON content must use a .json filename, not .txt.");
            return "text/plain";
        }
        throw new IllegalArgumentException("Supported documents: PDF, PNG, JPEG, JSON or TXT.");
    }

    private String displayName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) { }
        String value = uri.getLastPathSegment();
        return value == null ? "supporting-document" : value;
    }

    private String safeFileName(String value) {
        String cleaned = value == null ? "document" : value.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.isEmpty()) cleaned = "document";
        return cleaned.substring(0, Math.min(120, cleaned.length()));
    }

    private void updateAttachmentLabel() {
        if (attachments.isEmpty()) {
            attachmentView.setText("No files attached. PDFs, PNG/JPEG images, JSON and plain text are accepted.");
            return;
        }
        StringBuilder value = new StringBuilder();
        for (DraftStore.Attachment item : attachments) {
            if (value.length() > 0) value.append("\n");
            value.append(item.fileName).append(" · ").append(item.sizeBytes).append(" bytes");
        }
        attachmentView.setText(value.toString());
    }

    private void renderDrafts() {
        if (draftList == null) return;
        draftList.removeAllViews();
        List<DraftStore.Draft> saved = drafts.list();
        if (saved.isEmpty()) {
            draftList.addView(label("No local drafts yet.", 12, MUTED));
            return;
        }
        for (DraftStore.Draft draft : saved) {
            Button item = button(draft.title + " · " + draft.status);
            item.setOnClickListener(v -> loadDraft(draft.id));
            draftList.addView(item, margin(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 0, 4, 0, 0));
        }
    }

    private void loadDraft(String id) {
        DraftStore.Draft draft = drafts.get(id);
        if (draft == null) return;
        activeDraftId = draft.id;
        titleField.setText(draft.title);
        industryField.setText(draft.industry);
        descriptionField.setText(draft.description);
        outcomeField.setText(draft.expectedOutcome);
        constraintsField.setText(constraintsToLines(draft.constraintsJson));
        attachments.clear();
        attachments.addAll(draft.attachments);
        updateAttachmentLabel();
        jobView.setText("Problem: " + draft.problemId + "\nJob: " + draft.jobId + "\nState: " + draft.status);
        setStatus("Loaded local draft " + draft.id);
    }

    private String constraintsToLines(String value) {
        try {
            JSONArray array = new JSONArray(value);
            ArrayList<String> lines = new ArrayList<>();
            for (int i = 0; i < array.length(); i++) lines.add(array.optString(i));
            return android.text.TextUtils.join("\n", lines);
        } catch (Exception error) {
            return "";
        }
    }

    private void openSurface(String address) {
        try {
            Uri uri = Uri.parse(address);
            String host = uri.getHost();
            if (!"https".equals(uri.getScheme()) ||
                    !("uarefake.space".equals(host) || "uarefake.com".equals(host))) {
                throw new IllegalArgumentException("Only official SOLVEX HTTPS surfaces can be opened.");
            }
            Intent workspace = new Intent(this, WorkspaceActivity.class);
            workspace.putExtra(WorkspaceActivity.EXTRA_URL, uri.toString());
            workspace.putExtra(WorkspaceActivity.EXTRA_TITLE, "SOLVEX Workspace");
            startActivity(workspace);
        } catch (Exception error) {
            setStatus("SOLVEX workspace could not be opened: " + safeMessage(error));
        }
    }

    private void loadMarketplaceCatalog() {
        if (marketplaceView == null) return;
        marketplaceView.setText("Loading authoritative published catalog…");
        io.execute(() -> {
            try {
                JSONObject payload = requestJson("/api/enterprise/marketplace/catalog", "GET", null, null);
                if (!"AUTHORITATIVE_PUBLISHED_CATALOG".equals(payload.optString("state")) ||
                        payload.optBoolean("execution_authorized", true)) {
                    throw new IllegalStateException("Catalog authority contract was not satisfied.");
                }
                JSONArray products = payload.optJSONArray("products");
                if (products == null) throw new IllegalStateException("Catalog response did not contain a products list.");
                StringBuilder display = new StringBuilder();
                int accepted = 0;
                boolean storageReady = !payload.has("persistence") || "READY".equals(payload.optString("persistence"));
                for (int i = 0; storageReady && i < products.length() && accepted < 25; i++) {
                    JSONObject product = products.optJSONObject(i);
                    if (product == null || !isPublishedProduct(product)) continue;
                    if (display.length() > 0) display.append("\n\n");
                    display.append(product.optString("name"))
                            .append("\n")
                            .append(product.optString("category"))
                            .append(" · $")
                            .append(String.format(Locale.US, "%.2f", product.optLong("priceCents") / 100.0))
                            .append("\nSolution job: ")
                            .append(product.optString("solutionJobId"))
                            .append("\nArtifact SHA-256: ")
                            .append(product.optString("artifactSha256"))
                            .append("\nEvidence SHA-256: ")
                            .append(product.optString("evidenceBundleSha256"));
                    accepted++;
                }
                String resultText = accepted == 0
                        ? "No products currently satisfy the authoritative publication contract. No local fallback products are shown."
                        : accepted + " verified published product(s)\n\n" + display;
                if (!storageReady) {
                    resultText += "\n\nPersistent marketplace storage is not ready. Publication remains unavailable.";
                }
                final String result = resultText;
                runOnUiThread(() -> marketplaceView.setText(result));
                setStatus("Marketplace catalog checked. " + accepted + " authoritative product(s) displayed.");
            } catch (Exception error) {
                runOnUiThread(() -> marketplaceView.setText("Catalog unavailable or rejected: " + safeMessage(error) +
                        "\nNo local or unverified products are displayed."));
                setStatus("Marketplace catalog was not confirmed: " + safeMessage(error));
            }
        });
    }

    private boolean isPublishedProduct(JSONObject product) {
        String artifact = product.optString("artifactSha256", "");
        String evidence = product.optString("evidenceBundleSha256", "");
        return CatalogPublicationPolicy.isEligible(
                product.optString("id", ""),
                product.optString("slug", ""),
                product.optString("name", ""),
                product.optString("category", ""),
                product.optLong("priceCents", 0),
                product.optString("currency", ""),
                artifact,
                evidence,
                product.optString("availability", ""),
                product.optBoolean("approvedForCommercialRelease", false),
                product.optString("solutionJobId", "")
        );
    }

    private void refreshSelectedJob() {
        if (activeDraftId.isEmpty()) {
            setStatus("Load a saved draft first.");
            return;
        }
        DraftStore.Draft draft = drafts.get(activeDraftId);
        if (draft == null || draft.problemId.isEmpty() || draft.jobId.isEmpty() || sessionToken == null) {
            setStatus("A persisted problem, job ID and verified tenant session are required for readback.");
            return;
        }
        io.execute(() -> {
            try {
                JSONObject response = requestJson("/api/enterprise/problems/" + draft.problemId +
                        "/solution-jobs/" + draft.jobId, "GET", sessionToken, null);
                JSONObject job = response.optJSONObject("job");
                JSONObject source = job != null ? job : response;
                String rendered = JobProgressPolicy.render(
                        draft.problemId,
                        draft.jobId,
                        firstNonEmpty(source.optString("status", ""), source.optString("state", ""), response.optString("state", "")),
                        firstNonEmpty(source.optString("current_stage", ""), source.optString("stage", ""), stringify(source, "currentStage")),
                        firstNonEmpty(stringify(source, "completed_stages"), stringify(source, "completedStages"))
                ) + ProductReadbackPolicy.render(
                        firstNonEmpty(source.optString("productId", ""), response.optString("productId", "")),
                        firstNonEmpty(source.optString("productStatus", ""), response.optString("productStatus", "")),
                        firstNonEmpty(source.optString("productAvailability", ""), response.optString("productAvailability", "")),
                        firstNonEmpty(source.optString("artifactSha256", ""), response.optString("artifactSha256", "")),
                        firstNonEmpty(source.optString("releaseAuthorization", ""), response.optString("releaseAuthorization", ""))
                );
                runOnUiThread(() -> jobView.setText(rendered));
                setStatus("Tenant-scoped job readback confirmed.");
            } catch (Exception error) {
                setStatus("Job readback not confirmed: " + safeMessage(error));
            }
        });
    }

    private void shareCurrentDraft() {
        // Export the current form, not a stale database snapshot of a previously loaded draft.
        DraftStore.Draft draft = saveDraftFromForm();
        if (draft == null) return;
        try {
            JSONObject value = new JSONObject();
            value.put("schema", "SOLVEX_MOBILE_DRAFT_V1");
            value.put("title", draft.title);
            value.put("industry", draft.industry);
            value.put("description", draft.description);
            value.put("constraints", new JSONArray(draft.constraintsJson));
            value.put("expected_outcome", draft.expectedOutcome);
            value.put("status", draft.status);
            value.put("problem_id", draft.problemId);
            value.put("job_id", draft.jobId);
            JSONArray docs = new JSONArray();
            for (DraftStore.Attachment item : draft.attachments) docs.put(item.fileName);
            value.put("supporting_documents", docs);
            File directory = new File(getFilesDir(), "shared");
            if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Share storage unavailable.");
            File file = new File(directory, "solvex-draft-" + draft.id + ".json");
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(value.toString(2).getBytes(StandardCharsets.UTF_8));
            }
            shareFile(file, "application/json");
        } catch (Exception error) {
            setStatus("Draft export failed: " + safeMessage(error));
        }
    }

    private void shareLatestAttachment() {
        if (attachments.isEmpty()) {
            setStatus("Attach a document first.");
            return;
        }
        DraftStore.Attachment attachment = attachments.get(attachments.size() - 1);
        try {
            File source = new File(attachment.path);
            File directory = new File(getFilesDir(), "shared");
            if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Share storage unavailable.");
            File target = new File(directory, safeFileName(attachment.fileName));
            try (FileInputStream input = new FileInputStream(source); FileOutputStream output = new FileOutputStream(target)) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            }
            shareFile(target, attachment.contentType);
        } catch (Exception error) {
            setStatus("File share could not start: " + safeMessage(error));
        }
    }

    private void shareFile(File file, String mime) {
        Uri uri = ShareFileProvider.uriFor(this, file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.setClipData(ClipData.newUri(getContentResolver(), file.getName(), uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(send, "Share with Bluetooth or another app"));
    }

    private static String stringify(JSONObject source, String key) {
        if (source == null || !source.has(key) || source.isNull(key)) return "";
        Object value = source.opt(key);
        return value == null ? "" : String.valueOf(value);
    }

    private static String firstNonEmpty(String... values) {
        for (String value : values) {
            if (value != null && !value.trim().isEmpty() && !"null".equals(value)) return value;
        }
        return "";
    }

    private String safeMessage(Exception error) {
        String message = error.getMessage();
        if (message == null || message.trim().isEmpty()) return error.getClass().getSimpleName();
        String cleaned = message.replaceAll("[\\r\n]+", " ");
        return cleaned.substring(0, Math.min(220, cleaned.length()));
    }

    private static final class ApiException extends Exception {
        final int status;
        final JSONObject payload;
        ApiException(int status, String message, JSONObject payload) {
            super(message);
            this.status = status;
            this.payload = payload;
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri data = intent == null ? null : intent.getData();
        if (data != null && "solvex".equals(data.getScheme()) && "auth".equals(data.getHost())) {
            sessionToken = vault.load();
            String token = sessionToken;
            if (token != null) io.execute(() -> verifySession(token));
            else setStatus("Returning from browser sign-in. Waiting for tenant verification…");
        }
    }

    private void playCanonicalDaisyVoice() {
        speakDaisy(DaisyAvailabilityPolicy.UNAVAILABLE);
    }

    private boolean daisyVoiceAuthorized() {
        return verifiedDaisyToken != null && verifiedDaisyToken.equals(sessionToken);
    }

    private void speakDaisyGuide(String explanation) {
        if (!daisyVoiceAuthorized()) {
            android.widget.Toast.makeText(this, "Sign in with your verified SOLVEX account to hear Daisy's canonical F4 voice.", android.widget.Toast.LENGTH_LONG).show();
            return;
        }
        speakDaisy(explanation);
    }

    private void speakDaisy(String requestedUtterance) {
        if (!isNetworkAvailable()) {
            setStatus("Daisy voice failed: network unavailable. Android TTS is not used.");
            return;
        }
        if (daisyVoiceWebView == null) {
            setStatus("Daisy F4 ONNX client is unavailable. Android TTS is not used.");
            return;
        }
        String utterance = requestedUtterance;
        guideSpeechPending = !DaisyAvailabilityPolicy.UNAVAILABLE.equals(requestedUtterance);
        if (!daisyVoiceReady) {
            pendingDaisyUtterance = utterance;
            setStatus("Loading checksum-pinned Daisy F4 ONNX model on this device…");
            return;
        }
        setStatus("Synthesizing canonical Daisy F4 locally on this device…");
        daisyVoiceWebView.speak(utterance);
    }

    private void releaseDaisyPlayer() {
        if (daisyPlayer == null) return;
        try {
            daisyPlayer.stop();
        } catch (Exception ignored) { }
        daisyPlayer.release();
        daisyPlayer = null;
    }

    @Override public void onBackPressed() {
        if (daisyNativeGuide != null && daisyNativeGuide.isActive()) {
            daisyNativeGuide.stop();
            return;
        }
        super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (daisyNativeGuide != null) daisyNativeGuide.stop();
        io.shutdownNow();
        releaseDaisyPlayer();
        if (daisyVoiceWebView != null) daisyVoiceWebView.destroy();
        if (drafts != null) drafts.close();
        super.onDestroy();
    }
}
