// =====================================================================
// TRIOVERSE — REALTIME LAYER
// Wraps Supabase Realtime for: online presence, typing indicators, and
// live message/reaction streams. Every subscribe() returns an unsubscribe
// handle — callers MUST clean up when leaving a page/conversation.
// =====================================================================

const Presence = {
  _channel: null,
  _profileId: null,

  async goOnline(profileId) {
    this._profileId = profileId;
    await sb.from("user_presence").upsert({
      profile_id: profileId, is_online: true, last_seen: new Date().toISOString(),
    });
    // Mark offline automatically if the tab closes.
    window.addEventListener("beforeunload", () => navigator.sendBeacon &&
      this._beaconOffline());
    this._heartbeat = setInterval(() => {
      sb.from("user_presence").update({ last_seen: new Date().toISOString() })
        .eq("profile_id", profileId).then(() => {});
    }, 60000);
  },

  async goOffline() {
    if (!this._profileId) return;
    clearInterval(this._heartbeat);
    await sb.from("user_presence").update({
      is_online: false, last_seen: new Date().toISOString(),
    }).eq("profile_id", this._profileId);
  },

  _beaconOffline() {
    // Best-effort synchronous-ish update; full guarantee isn't possible
    // from the browser, so user_presence also has a staleness check
    // (last_seen older than a few minutes = treat as offline) in the UI.
    sb.from("user_presence").update({ is_online: false }).eq("profile_id", this._profileId);
  },

  subscribeAll(onChange) {
    const channel = sb
      .channel("presence-all")
      .on("postgres_changes", { event: "*", schema: "public", table: "user_presence" }, onChange)
      .subscribe();
    return () => sb.removeChannel(channel);
  },

  isFresh(lastSeenStr, staleMinutes = 2) {
    return (Date.now() - new Date(lastSeenStr).getTime()) < staleMinutes * 60000;
  },
};

const Typing = {
  _channel: null,

  join(conversationId, myProfileId, myName, onTyping) {
    const channel = sb.channel(`typing-${conversationId}`, {
      config: { broadcast: { self: false } },
    });
    channel
      .on("broadcast", { event: "typing" }, (payload) => onTyping(payload.payload))
      .subscribe();
    this._channel = channel;

    let debounceTimer;
    return {
      notifyTyping: () => {
        channel.send({
          type: "broadcast", event: "typing",
          payload: { profileId: myProfileId, name: myName, typing: true },
        });
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          channel.send({
            type: "broadcast", event: "typing",
            payload: { profileId: myProfileId, name: myName, typing: false },
          });
        }, 2500);
      },
      leave: () => {
        clearTimeout(debounceTimer);
        sb.removeChannel(channel);
      },
    };
  },
};

const ChatRealtime = {
  /**
   * Subscribe to live inserts/updates/deletes for a single conversation.
   * Returns an unsubscribe function — call it when leaving the chat.
   */
  subscribeToConversation(conversationId, handlers) {
    const channel = sb
      .channel(`conv-${conversationId}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => handlers.onInsert && handlers.onInsert(payload.new))
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => handlers.onUpdate && handlers.onUpdate(payload.new))
      .on("postgres_changes",
        { event: "*", schema: "public", table: "message_reactions" },
        (payload) => handlers.onReaction && handlers.onReaction(payload))
      .subscribe();
    return () => sb.removeChannel(channel);
  },

  /** Subscribe to new messages across ALL of my conversations (for unread badges / notifications). */
  subscribeToInbox(conversationIds, onNewMessage) {
    const channel = sb
      .channel("inbox")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        if (conversationIds.includes(payload.new.conversation_id)) onNewMessage(payload.new);
      })
      .subscribe();
    return () => sb.removeChannel(channel);
  },
};

window.Presence = Presence;
window.Typing = Typing;
window.ChatRealtime = ChatRealtime;
