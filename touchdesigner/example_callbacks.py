# Example callback patterns for the Claude Extension in TouchDesigner.
#
# ── Pattern 1: Button triggers a question ────────────────────────────────────
# Place this in the Button COMP's Callbacks DAT.
#
def onOffToOn(channel, sampleIndex, val, prev):
    prompt = op("text_prompt").par.text      # read from a Text DAT or field
    ext.ClaudeExt.Ask(prompt)


# ── Pattern 2: Receive the response in a separate DAT ────────────────────────
# Set the Callbackdat parameter on the ownerComp to point to a DAT that
# contains this module (e.g. a Text DAT named "claude_callbacks").
#
def onClaudeResponse(text):
    op("text_response").par.text = text      # write into a Text TOP / overlay
    op("table_history").appendRow([text])    # log to a Table DAT


# ── Pattern 3: Streaming response to a Text DAT ──────────────────────────────
# In any Execute DAT or script:
#
def streamExample():
    ext.ClaudeExt.StreamAsk(
        "Write a haiku about generative art.",
        output_dat="text_response",          # name of Text DAT in the same network
    )


# ── Pattern 4: Vision — send the current frame from a TOP ────────────────────
# In any Execute DAT or script:
#
def visionExample():
    ext.ClaudeExt.AskWithImage(
        "Describe what you see in this image.",
        top_op=op("moviefilein1"),
    )


# ── Pattern 5: Poll IsLoading / LastResponse from a CHOP Execute DAT ─────────
# In a CHOP Execute DAT (fires every frame):
#
def onFrameStart(frame):
    loading = ext.ClaudeExt.IsLoading
    op("constant_loading")[0] = int(loading)   # drive a Constant CHOP

    if not loading and ext.ClaudeExt.LastResponse:
        op("text_status").par.text = ext.ClaudeExt.LastResponse


# ── Pattern 6: Multi-turn conversation via a Table DAT ───────────────────────
# Sends user messages in sequence; history is maintained automatically.
#
def multiTurnExample():
    ext.ClaudeExt.Ask("My name is Yash.")
    # Wait for response, then:
    # ext.ClaudeExt.Ask("What is my name?")   # Claude will remember
    #
    # To start a fresh conversation:
    # ext.ClaudeExt.ClearHistory()
