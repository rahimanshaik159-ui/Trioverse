// =====================================================================
// TRIOVERSE — REAL-TIME CHAT
// Group chat + 3 private 1:1 chats, backed by Supabase Realtime.
// =====================================================================

(async () => {
  const me = await Auth.requireAuth();
  if (!me) return;
  Presence.goOnline(me.id);

  const EMOJIS = ["❤️", "😂", "🔥", "👍", "😮", "😢"];
  let profilesById = {};
  let conversations = [];       // [{id, type, name, members:[profile], lastMessage, unread}]
  let activeConversationId = null;
  let unsubConv = null;
  let typingCtl = null;
  let messagesCache = [];       // messages for active conversation, oldest→newest
  let oldestLoadedAt = null;
  let replyTarget = null;
  let presenceById = {};

  const listEl = document.getElementById("chatListItems");
  const windowEl = document.getElementById("chatWindow");

  // ---------------- Bootstrap ----------------
  const allProfiles = await Data.getProfiles();
  profilesById = Object.fromEntries(allProfiles.map(p => [p.id, p]));

  await loadPresence();
  Presence.subscribeAll(() => loadPresence().then(() => { renderChatList(); if (activeConversationId) renderHeader(); }));

  await loadConversations();
  renderChatList();

  ChatRealtime.subscribeToInbox(conversations.map(c => c.id), async (msg) => {
    const conv = conversations.find(c => c.id === msg.conversation_id);
    if (!conv) return;

    // Update conversation preview
    conv.lastMessage = msg;

    // If this conversation is currently open, load the message immediately
    if (msg.conversation_id === activeConversationId) {

      // Prevent duplicates
      if (!messagesCache.some(m => m.id === msg.id)) {

        const { data, error } = await sb
          .from("messages")
          .select("*, message_reactions(*), message_attachments(*)")
          .eq("id", msg.id)
          .single();

        if (!error && data) {
          messagesCache.push(data);
          renderMessages(true);

          const activeConv = conversations.find(
            c => c.id === activeConversationId
          );

          if (activeConv) {
            markVisibleAsRead(activeConv);
          }
        }
      }
    }

    // Unread count for messages from other people
    if (
      msg.conversation_id !== activeConversationId &&
      msg.sender_id !== me.id
    ) {
      conv.unread = (conv.unread || 0) + 1;

      Utils.toast(
        `New message from ${profilesById[msg.sender_id]?.nickname || "someone"
        }`,
        "info"
      );
    }

    renderChatList();
  });

  async function loadPresence() {
    const { data } = await sb.from("user_presence").select("*");
    presenceById = Object.fromEntries((data || []).map(p => [p.profile_id, p]));
  }

  async function loadConversations() {
    const { data: members } = await sb.from("conversation_members").select("conversation_id").eq("profile_id", me.id);
    const convIds = members.map(m => m.conversation_id);
    const { data: convs } = await sb.from("conversations").select("*, conversation_members(profile_id)").in("id", convIds);

    conversations = await Promise.all(convs.map(async (c) => {
      const memberIds = c.conversation_members.map(m => m.profile_id).filter(id => id !== me.id);
      const { data: lastMsgRows } = await sb.from("messages")
        .select("*").eq("conversation_id", c.id).order("created_at", { ascending: false }).limit(1);
      const { count: unread } = await sb.from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", c.id)
        .neq("sender_id", me.id)
        .not("id", "in", `(select message_id from message_reads where profile_id='${me.id}')`);
      return {
        id: c.id, type: c.type, name: c.name,
        members: memberIds.map(id => profilesById[id]).filter(Boolean),
        lastMessage: lastMsgRows?.[0] || null,
        unread: unread || 0,
      };
    }));
    // group chat first, then alphabetical direct chats
    conversations.sort((a, b) => (a.type === "group" ? -1 : b.type === "group" ? 1 : 0));
  }

  function convDisplayName(c) {
    return c.type === "group" ? (c.name || "TRIO BROTHERHOOD") : c.members[0]?.nickname || "Direct";
  }
  function convPhoto(c) {
    return c.type === "group" ? null : c.members[0]?.photo_url;
  }
  function isOnline(profileId) {
    const p = presenceById[profileId];
    return p && p.is_online && Presence.isFresh(p.last_seen);
  }

  function renderChatList() {
    if (!conversations.length) {
      listEl.innerHTML = `<div class="empty-state"><div class="icon">💬</div>No conversations yet.</div>`;
      return;
    }
    listEl.innerHTML = conversations.map(c => {
      const photo = convPhoto(c);
      const online = c.type === "group" ? c.members.some(m => isOnline(m.id)) : isOnline(c.members[0]?.id);
      const lastText = c.lastMessage
        ? (c.lastMessage.deleted_at ? "Message deleted" : (c.lastMessage.content || (c.lastMessage.attachment_hint || "📎 Attachment")))
        : "No messages yet";
      return `
      <div class="chat-list-item ${c.id === activeConversationId ? "active" : ""}" data-id="${c.id}">
        <div class="avatar-wrap">
          ${photo
          ? `<img class="chat-avatar" src="${photo}" alt="" />`
          : `<div class="chat-avatar" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--blue),var(--purple));font-weight:700;">👥</div>`}
          <span class="presence-dot ${online ? "online" : ""}"></span>
        </div>
        <div class="chat-list-info">
          <div class="name">${convDisplayName(c)}</div>
          <div class="last-msg">${Utils.escapeHtml(String(lastText)).slice(0, 60)}</div>
        </div>
        <div class="chat-list-meta">
          <div>${c.lastMessage ? Utils.timeAgo(c.lastMessage.created_at) : ""}</div>
          ${c.unread ? `<span class="unread-badge">${c.unread}</span>` : ""}
        </div>
      </div>`;
    }).join("");

    Utils.qsa(".chat-list-item", listEl).forEach(el => el.addEventListener("click", () => openConversation(el.dataset.id)));
  }

  document.getElementById("chatSearch").addEventListener("input", Utils.debounce(async (e) => {
    const q = e.target.value.trim();
    if (!q) return renderChatList();
    // search conversation names + message content within my conversations
    const matches = conversations.filter(c => convDisplayName(c).toLowerCase().includes(q.toLowerCase()));
    listEl.innerHTML = matches.length
      ? matches.map(c => `<div class="chat-list-item" data-id="${c.id}"><div class="chat-list-info"><div class="name">${convDisplayName(c)}</div></div></div>`).join("")
      : `<div class="empty-state">No matches.</div>`;
    Utils.qsa(".chat-list-item", listEl).forEach(el => el.addEventListener("click", () => openConversation(el.dataset.id)));
  }, 300));

  // ---------------- Open a conversation ----------------
  async function openConversation(id) {
    if (unsubConv) { unsubConv(); unsubConv = null; }
    if (typingCtl) { typingCtl.leave(); typingCtl = null; }
    activeConversationId = id;
    const conv = conversations.find(c => c.id === id);
    conv.unread = 0;
    renderChatList();

    windowEl.classList.add("active");
    windowEl.innerHTML = `
      <div class="chat-header">
        <button class="icon-btn back-btn" id="backBtn">←</button>
        <div class="avatar-wrap">
          ${convPhoto(conv) ? `<img class="chat-avatar" src="${convPhoto(conv)}" />` : `<div class="chat-avatar" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--blue),var(--purple));">👥</div>`}
          <span class="presence-dot" id="headerDot"></span>
        </div>
        <div>
          <div style="font-weight:600;">${convDisplayName(conv)}</div>
          <div class="status" id="headerStatus"></div>
        </div>
      </div>
      <div class="chat-messages" id="chatMessages"><div class="page-loader"><span class="spinner"></span></div></div>
      <div class="typing-indicator" id="typingIndicator"></div>
      <div class="chat-composer">
        <div class="reply-preview-bar hidden" id="replyBar"></div>
        <div class="emoji-row hidden" id="emojiRow">${EMOJIS.map(e => `<button type="button" data-emoji="${e}">${e}</button>`).join("")}</div>
        <div class="composer-row">
          <button class="icon-btn" id="emojiToggle">😊</button>
          <button class="icon-btn" id="attachBtn">📎</button>
          <input type="file" id="attachInput" hidden accept="image/*,video/*,.pdf,.doc,.docx,.txt" />
          <textarea id="composerInput" placeholder="Message..." rows="1"></textarea>
          <button class="btn btn-primary btn-sm" id="sendBtn">Send</button>
        </div>
        <div class="progress-bar hidden" id="uploadProgress"><div class="progress-bar-fill" id="uploadProgressFill"></div></div>
      </div>`;

    document.getElementById("backBtn").addEventListener("click", () => {
      windowEl.classList.remove("active");
      activeConversationId = null;
    });
    renderHeader();

    messagesCache = [];
    oldestLoadedAt = null;
    await loadMessages(conv);
    subscribeConversation(conv);
    wireComposer(conv);
  }

  function renderHeader() {
    const conv = conversations.find(c => c.id === activeConversationId);
    if (!conv) return;
    const dot = document.getElementById("headerDot");
    const status = document.getElementById("headerStatus");
    if (!dot) return;
    if (conv.type === "group") {
      const onlineNames = conv.members.filter(m => isOnline(m.id)).map(m => m.nickname);
      dot.classList.toggle("online", onlineNames.length > 0);
      status.textContent = onlineNames.length ? `${onlineNames.join(", ")} online` : "All offline";
    } else {
      const m = conv.members[0];
      const online = isOnline(m?.id);
      dot.classList.toggle("online", online);
      status.textContent = online ? "🟢 Online" : `⚫ Last seen ${presenceById[m?.id] ? Utils.timeAgo(presenceById[m.id].last_seen) : "a while ago"}`;
    }
  }

  async function loadMessages(conv, loadMore = false) {
    const container = document.getElementById("chatMessages");
    let q = sb.from("messages")
      .select("*, message_reactions(*), message_attachments(*)")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: false })
      .limit(30);
    if (loadMore && oldestLoadedAt) q = q.lt("created_at", oldestLoadedAt);
    const { data, error } = await q;
    if (error) { container.innerHTML = `<div class="empty-state">Couldn't load messages.</div>`; return; }
    const batch = (data || []).reverse();
    if (batch.length) oldestLoadedAt = batch[0].created_at;
    messagesCache = loadMore ? [...batch, ...messagesCache] : batch;
    if (!messagesCache.length) {
      container.innerHTML = `<div class="empty-state"><div class="icon">💬</div>No messages yet. Start the conversation.</div>`;
      return;
    }
    renderMessages(!loadMore);
    markVisibleAsRead(conv);
  }

  function renderMessages(scrollToBottom) {
    const container = document.getElementById("chatMessages");
    let html = "";
    let lastDay = null;
    for (const m of messagesCache) {
      const day = new Date(m.created_at).toDateString();
      if (day !== lastDay) {
        html += `<div class="msg-day-sep">${Utils.formatDate(m.created_at)}</div>`;
        lastDay = day;
      }
      html += renderMessageRow(m);
    }
    container.innerHTML = `<button class="btn btn-ghost btn-sm" id="loadMoreBtn" style="align-self:center;">Load earlier messages</button>` + html;
    document.getElementById("loadMoreBtn")?.addEventListener("click", async () => {
      const conv = conversations.find(c => c.id === activeConversationId);
      const prevHeight = container.scrollHeight;
      await loadMessages(conv, true);
      container.scrollTop = container.scrollHeight - prevHeight;
    });
    wireMessageActions();
    if (scrollToBottom) container.scrollTop = container.scrollHeight;
  }

  function renderMessageRow(m) {
    const mine = m.sender_id === me.id;
    const sender = profilesById[m.sender_id];
    const reply = m.reply_to_id ? messagesCache.find(x => x.id === m.reply_to_id) : null;
    const reactions = {};
    (m.message_reactions || []).forEach(r => { reactions[r.emoji] = reactions[r.emoji] || []; reactions[r.emoji].push(r.profile_id); });
    const attachments = m.message_attachments || [];

    return `
      <div class="msg-row ${mine ? "mine" : ""}" data-id="${m.id}">
        <img src="${sender?.photo_url}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;flex-shrink:0;" />
        <div class="msg-bubble-wrap">
          <div class="msg-bubble">
            ${!mine ? `<div style="font-size:.72rem;color:var(--cyan);margin-bottom:2px;">${sender?.nickname || ""}</div>` : ""}
            ${reply ? `<div class="msg-reply-preview">↩ ${Utils.escapeHtml((reply.content || "Attachment").slice(0, 60))}</div>` : ""}
            ${m.deleted_at
        ? `<em style="color:var(--gray);">Message deleted</em>`
        : `${m.content ? Utils.escapeHtml(m.content) : ""}${m.edited_at ? ` <span class="meta" style="font-size:.68rem;">(edited)</span>` : ""}`}
            ${attachments.map(a => renderAttachment(a)).join("")}
          </div>
          <div class="msg-meta-row ${mine ? "" : ""}">
            <span>${Utils.formatTime(m.created_at)}</span>
          </div>
          <div class="msg-reactions">
            ${Object.entries(reactions).map(([emoji, ids]) => `
              <button class="reaction-pill ${ids.includes(me.id) ? "mine" : ""}" data-emoji="${emoji}" data-msg="${m.id}">${emoji} ${ids.length}</button>`).join("")}
          </div>
        </div>
        ${!m.deleted_at ? `
        <div class="msg-actions">
          <button data-act="react" data-msg="${m.id}" title="React">😊</button>
          <button data-act="reply" data-msg="${m.id}" title="Reply">↩</button>
          ${mine ? `<button data-act="edit" data-msg="${m.id}" title="Edit">✎</button>` : ""}
          ${mine ? `<button data-act="delete" data-msg="${m.id}" title="Delete">🗑</button>` : ""}
        </div>` : ""}
      </div>`;
  }

  function renderAttachment(a) {
    return `<div class="msg-attachment" data-path="${a.storage_path}" data-type="${a.file_type}">
      <div class="skeleton" style="width:200px;height:140px;border-radius:12px;" data-loading="1"></div>
    </div>`;
  }

  async function hydrateAttachments() {
    for (const el of Utils.qsa(".msg-attachment[data-loading]")) {
      const path = el.dataset.path;
      const type = el.dataset.type;
      const url = await Data.signedUrl(window.TRIOVERSE_CONFIG.BUCKETS.chat, path).catch(() => null);
      if (!url) continue;
      el.innerHTML = type === "video"
        ? `<video src="${url}" controls></video>`
        : type === "image"
          ? `<img src="${url}" loading="lazy" />`
          : `<a href="${url}" target="_blank" class="btn btn-secondary btn-sm">📄 Download file</a>`;
      el.removeAttribute("data-loading");
      if (type === "image" || type === "video") {
        el.addEventListener("click", () => openViewer([{ url, media_type: type }], 0));
      }
    }
  }

  function openViewer(mediaList, startIdx) {
    let idx = startIdx;
    const root = document.getElementById("viewerRoot");
    function render() {
      const item = mediaList[idx];
      root.innerHTML = `
        <div class="viewer-overlay" id="viewerOverlay">
          <button class="icon-btn viewer-close" id="viewerClose">✕</button>
          ${item.media_type === "video" ? `<video src="${item.url}" controls autoplay></video>` : `<img src="${item.url}" alt="" />`}
        </div>`;
      document.getElementById("viewerClose").addEventListener("click", () => root.innerHTML = "");
      document.getElementById("viewerOverlay").addEventListener("click", (e) => { if (e.target.id === "viewerOverlay") root.innerHTML = ""; });
    }
    render();
  }

  function wireMessageActions() {
    hydrateAttachments();
    Utils.qsa(".msg-actions button").forEach(btn => {
      btn.addEventListener("click", (e) => handleMsgAction(btn.dataset.act, btn.dataset.msg));
    });
    Utils.qsa(".reaction-pill").forEach(btn => {
      btn.addEventListener("click", () => toggleReaction(btn.dataset.msg, btn.dataset.emoji));
    });
  }

  async function handleMsgAction(act, msgId) {
    const msg = messagesCache.find(m => m.id === msgId);
    if (act === "reply") {
      replyTarget = msg;
      showReplyBar();
    } else if (act === "react") {
      showEmojiPicker(msgId);
    } else if (act === "edit") {
      const newText = prompt("Edit message:", msg.content || "");
      if (newText != null && newText.trim() && newText !== msg.content) {
        await sb.from("messages").update({ content: newText.trim(), edited_at: new Date().toISOString() }).eq("id", msgId);
      }
    } else if (act === "delete") {
      const ok = await Utils.confirmDialog("This message will be deleted for everyone in this chat.", { title: "Delete message?" });
      if (!ok) return;
      await sb.from("messages").update({ deleted_at: new Date().toISOString(), content: null }).eq("id", msgId);
    }
  }

  function showEmojiPicker(msgId) {
    const row = document.getElementById("emojiRow");
    row.classList.remove("hidden");
    row.dataset.forMsg = msgId;
  }

  async function toggleReaction(msgId, emoji) {
    const msg = messagesCache.find(m => m.id === msgId);
    const existing = (msg.message_reactions || []).find(r => r.profile_id === me.id && r.emoji === emoji);
    if (existing) {
      await sb.from("message_reactions").delete().eq("id", existing.id);
    } else {
      await sb.from("message_reactions").insert({ message_id: msgId, profile_id: me.id, emoji });
    }
  }

  function showReplyBar() {
    const bar = document.getElementById("replyBar");
    bar.classList.remove("hidden");
    bar.innerHTML = `<span>Replying to: ${Utils.escapeHtml((replyTarget.content || "Attachment").slice(0, 50))}</span><button class="icon-btn" id="cancelReply">✕</button>`;
    document.getElementById("cancelReply").addEventListener("click", () => { replyTarget = null; bar.classList.add("hidden"); });
  }

  async function markVisibleAsRead(conv) {
    const unread = messagesCache.filter(m => m.sender_id !== me.id);
    if (!unread.length) return;
    const rows = unread.map(m => ({ message_id: m.id, profile_id: me.id }));
    await sb.from("message_reads").upsert(rows, { onConflict: "message_id,profile_id", ignoreDuplicates: true });
  }

  function subscribeConversation(conv) {
    unsubConv = ChatRealtime.subscribeToConversation(conv.id, {
      onInsert: async (row) => {
        // Prevent duplicate messages
        if (messagesCache.some(m => m.id === row.id)) {
          return;
        }

        const { data, error } = await sb
          .from("messages")
          .select("*, message_reactions(*), message_attachments(*)")
          .eq("id", row.id)
          .single();

        if (!error && data) {
          messagesCache.push(data);
          renderMessages(true);
          markVisibleAsRead(conv);
        }
      },
      onUpdate: (row) => {
        const idx = messagesCache.findIndex(m => m.id === row.id);
        if (idx > -1) { messagesCache[idx] = { ...messagesCache[idx], ...row }; renderMessages(false); }
      },
      onReaction: async () => {
        const { data } = await sb.from("messages").select("*, message_reactions(*), message_attachments(*)").eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(30);
        messagesCache = (data || []).reverse();
        renderMessages(false);
      },
    });

    typingCtl = Typing.join(conv.id, me.id, me.nickname, (payload) => {
      const el = document.getElementById("typingIndicator");
      if (!el) return;
      if (payload.profileId === me.id) return;
      el.textContent = payload.typing ? `${payload.name} is typing...` : "";
    });
  }

  function wireComposer(conv) {
    const input = document.getElementById("composerInput");
    const sendBtn = document.getElementById("sendBtn");
    const emojiToggle = document.getElementById("emojiToggle");
    const emojiRow = document.getElementById("emojiRow");
    const attachBtn = document.getElementById("attachBtn");
    const attachInput = document.getElementById("attachInput");

    input.addEventListener("input", () => { typingCtl?.notifyTyping(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    });
    sendBtn.addEventListener("click", send);

    emojiToggle.addEventListener("click", () => emojiRow.classList.toggle("hidden"));
    Utils.qsa("[data-emoji]", emojiRow).forEach(btn => btn.addEventListener("click", () => {
      const forMsg = emojiRow.dataset.forMsg;
      if (forMsg) { toggleReaction(forMsg, btn.dataset.emoji); emojiRow.dataset.forMsg = ""; emojiRow.classList.add("hidden"); }
      else { input.value += btn.dataset.emoji; input.focus(); }
    }));

    attachBtn.addEventListener("click", () => attachInput.click());

    async function send() {
      const text = input.value.trim();
      const file = attachInput.files[0];
      if (!text && !file) return;
      sendBtn.disabled = true;
      try {
        const { data: msg, error } = await sb.from("messages").insert({
          conversation_id: conv.id, sender_id: me.id, content: text || null,
          reply_to_id: replyTarget?.id || null,
        }).select().single();
        if (error) throw error;
        // Show my message immediately without waiting for Supabase Realtime
        if (!messagesCache.some(m => m.id === msg.id)) {
          messagesCache.push({
            ...msg,
            message_reactions: [],
            message_attachments: []
          });

          renderMessages(true);
        }

        // Update the conversation preview immediately
        const currentConv = conversations.find(c => c.id === conv.id);
        if (currentConv) {
          currentConv.lastMessage = msg;
          renderChatList();
        }

        if (file) {
          const check = Utils.validateFile(file, { maxMB: window.TRIOVERSE_CONFIG.MAX_UPLOAD_MB });
          if (!check.ok) throw new Error(check.reason);
          const progressWrap = document.getElementById("uploadProgress");
          progressWrap.classList.remove("hidden");
          const path = Utils.mediaPath(`chat/${conv.id}`, file);
          await Data.uploadFile(window.TRIOVERSE_CONFIG.BUCKETS.chat, path, file);
          document.getElementById("uploadProgressFill").style.width = "100%";
          const type = file.type.startsWith("image") ? "image" : file.type.startsWith("video") ? "video" : "file";
          await sb.from("message_attachments").insert({
            message_id: msg.id, storage_path: path, file_type: type, file_name: file.name, file_size: file.size,
          });
          setTimeout(() => { progressWrap.classList.add("hidden"); document.getElementById("uploadProgressFill").style.width = "0%"; }, 800);
        }

        input.value = "";
        attachInput.value = "";
        replyTarget = null;
        document.getElementById("replyBar")?.classList.add("hidden");
      } catch (err) {
        console.error(err);
        Utils.toast(err.message || "Message failed to send.", "error");
      } finally {
        sendBtn.disabled = false;
      }
    }
  }

  window.addEventListener("beforeunload", () => { if (unsubConv) unsubConv(); if (typingCtl) typingCtl.leave(); });
})();
