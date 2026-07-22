# Claude Extension for TouchDesigner
#
# SETUP
# -----
# 1. Run setup_claude.py once to install the anthropic SDK.
# 2. Set your API key as an environment variable before launching TD:
#      Windows: setx ANTHROPIC_API_KEY "sk-ant-..."
#      Or pass it directly via the Apikey custom parameter on the ownerComp.
# 3. Drop this file into a Text DAT, then set it as the Extension on a Base COMP.
#    Add these custom parameters to the Base COMP (Promote Parameters > New Parameter):
#      - Apikey     (String)  — optional, overrides env var
#      - Model      (String)  — default: claude-opus-4-7
#      - Maxtokens  (Int)     — default: 2048
#      - Callbackdat (String) — optional DAT to receive onClaudeResponse(text)
#
# USAGE from any DAT
# ------------------
#   # One-shot, no history
#   ext.ClaudeExt.Ask("Describe this image in one sentence.")
#
#   # Multi-turn conversation
#   ext.ClaudeExt.Ask("What colour is the sky?")
#   ext.ClaudeExt.Ask("Why?")   # history is preserved automatically
#
#   # Streaming (updates output_dat in real-time)
#   ext.ClaudeExt.StreamAsk("Write a haiku.", output_dat="text_response")
#
#   # Clear conversation history
#   ext.ClaudeExt.ClearHistory()
#
#   # Attach an image from a TOP (base64-encoded)
#   ext.ClaudeExt.AskWithImage("Describe this scene.", top_op=op("moviefilein1"))
#
#   # Check if a request is in flight
#   print(ext.ClaudeExt.IsLoading)
#
#   # Read the last text response
#   print(ext.ClaudeExt.LastResponse)

import threading
import os
import base64
import io

try:
    import anthropic
except ImportError:
    raise ImportError(
        "anthropic SDK not found. Run setup_claude.py inside TouchDesigner first."
    )


class ClaudeExt:
    def __init__(self, ownerComp):
        self.ownerComp = ownerComp
        self.client = None
        self.is_loading = False
        self.last_response = ""
        self.history = []           # multi-turn conversation
        self._lock = threading.Lock()
        self._init_client()

    # ------------------------------------------------------------------ #
    # Initialisation
    # ------------------------------------------------------------------ #

    def _init_client(self):
        api_key = self._get_api_key()
        if not api_key:
            print("[Claude] No API key found. Set ANTHROPIC_API_KEY env var or Apikey parameter.")
            return
        self.client = anthropic.Anthropic(api_key=api_key)
        print(f"[Claude] Client ready. Model: {self._model()}")

    def _get_api_key(self):
        try:
            key = self.ownerComp.par.Apikey.val
            if key:
                return key
        except AttributeError:
            pass
        return os.environ.get("ANTHROPIC_API_KEY", "")

    def _model(self):
        try:
            m = self.ownerComp.par.Model.val
            if m:
                return m
        except AttributeError:
            pass
        return "claude-opus-4-7"

    def _max_tokens(self):
        try:
            t = self.ownerComp.par.Maxtokens.val
            if t:
                return int(t)
        except (AttributeError, ValueError):
            pass
        return 2048

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #

    @property
    def IsLoading(self):
        return self.is_loading

    @property
    def LastResponse(self):
        return self.last_response

    def Ask(self, prompt, clear_history=False):
        """Send a text prompt to Claude. Non-blocking."""
        if not self.client:
            self._init_client()
        if clear_history:
            self.history = []

        self.history.append({"role": "user", "content": prompt})
        self._dispatch(list(self.history))

    def AskWithImage(self, prompt, top_op, clear_history=False):
        """
        Send a prompt alongside an image captured from a TOP operator.
        top_op: a reference to a TD TOP (e.g. op('moviefilein1'))
        """
        if not self.client:
            self._init_client()
        if clear_history:
            self.history = []

        image_b64 = self._top_to_base64(top_op)
        content = []
        if image_b64:
            content.append({
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/png",
                    "data": image_b64,
                },
            })
        content.append({"type": "text", "text": prompt})

        self.history.append({"role": "user", "content": content})
        self._dispatch(list(self.history))

    def StreamAsk(self, prompt, output_dat, clear_history=False):
        """
        Stream a response into a Text DAT named output_dat.
        output_dat: string name of a Text DAT in the same network, e.g. "text_response"
        """
        if not self.client:
            self._init_client()
        if clear_history:
            self.history = []

        self.history.append({"role": "user", "content": prompt})
        thread = threading.Thread(
            target=self._stream_worker,
            args=(list(self.history), output_dat),
            daemon=True,
        )
        self.is_loading = True
        thread.start()

    def ClearHistory(self):
        """Reset the conversation."""
        self.history = []

    # ------------------------------------------------------------------ #
    # Internal workers (run on background threads)
    # ------------------------------------------------------------------ #

    def _dispatch(self, messages):
        thread = threading.Thread(
            target=self._call_worker,
            args=(messages,),
            daemon=True,
        )
        self.is_loading = True
        thread.start()

    def _call_worker(self, messages):
        try:
            response = self.client.messages.create(
                model=self._model(),
                max_tokens=self._max_tokens(),
                thinking={"type": "adaptive"},
                messages=messages,
            )

            # Extract the last text block (thinking blocks may precede it)
            text = ""
            for block in response.content:
                if block.type == "text":
                    text = block.text

            with self._lock:
                self.last_response = text
                self.history.append({"role": "assistant", "content": text})

            self._schedule(self._fire_callback, text)

        except Exception as e:
            err = f"[Claude Error] {e}"
            self.last_response = err
            print(err)
        finally:
            self.is_loading = False

    def _stream_worker(self, messages, output_dat):
        full = ""
        try:
            with self.client.messages.stream(
                model=self._model(),
                max_tokens=self._max_tokens(),
                messages=messages,
            ) as stream:
                for chunk in stream.text_stream:
                    full += chunk
                    current = full
                    self._schedule(
                        lambda t, d=output_dat: op(d).__setattr__("text", t) if op(d) else None,
                        current,
                    )

            with self._lock:
                self.last_response = full
                self.history.append({"role": "assistant", "content": full})

            self._schedule(self._fire_callback, full)

        except Exception as e:
            err = f"[Claude Stream Error] {e}"
            self.last_response = err
            print(err)
        finally:
            self.is_loading = False

    # ------------------------------------------------------------------ #
    # TD main-thread scheduling helpers
    # ------------------------------------------------------------------ #

    def _schedule(self, fn, *args):
        """Push a callable onto TD's main thread (safe to call from any thread)."""
        run("args[0](*args[1:])", fn, *args, delayFrames=1)

    def _fire_callback(self, text):
        """Called on the main thread after a response arrives."""
        # Write to the configured callback DAT if set
        try:
            dat_name = self.ownerComp.par.Callbackdat.val
            if dat_name:
                dat_op = op(dat_name)
                if dat_op:
                    mod(dat_op).onClaudeResponse(text)
        except Exception as e:
            print(f"[Claude] Callback error: {e}")

        # Also write to ownerComp storage so other scripts can poll
        self.ownerComp.store("claude_last_response", text)
        self.ownerComp.store("claude_is_loading", False)

    # ------------------------------------------------------------------ #
    # Image helpers
    # ------------------------------------------------------------------ #

    def _top_to_base64(self, top_op):
        """Encode a TOP operator's current frame as a base64 PNG string."""
        try:
            pixels = top_op.numpyArray()          # shape: (h, w, c)  float32 0-1
            import numpy as np
            pixels_uint8 = (pixels * 255).astype("uint8")
            # PIL is not always available in TD; use raw numpy → PNG via struct if needed
            try:
                from PIL import Image as PILImage
                img = PILImage.fromarray(pixels_uint8, mode="RGBA" if pixels_uint8.shape[2] == 4 else "RGB")
                buf = io.BytesIO()
                img.save(buf, format="PNG")
                return base64.b64encode(buf.getvalue()).decode("utf-8")
            except ImportError:
                print("[Claude] PIL not available; install Pillow for image support.")
                return None
        except Exception as e:
            print(f"[Claude] Image capture error: {e}")
            return None
