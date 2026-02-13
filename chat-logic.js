// =============================================
// محرك الدردشة الملكي المطور - نسخة محسنة وسريعة
// مع 35+ طيف 3D وعادي ومميز
// =============================================

const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const roomId = new URLSearchParams(window.location.search).get('roomId') || 'general';

let currentPlayingAudio = null;
let currentPlayingBtn = null;
let messagesLoaded = false;
let messageCache = [];
let loadingMessages = false;

// نظام التحميل التدريجي
const MESSAGES_BATCH_SIZE = 20;
let lastMessageTimestamp = null;

// أعلام الدول
const NATION_FLAGS = {
    'العراق': '🇮🇶', 'السعودية': '🇸🇦', 'سوريا': '🇸🇾', 'فلسطين': '🇵🇸', 'الأردن': '🇯🇴',
    'مصر': '🇪🇬', 'الكويت': '🇰🇼', 'الإمارات': '🇦🇪', 'قطر': '🇶🇦', 'عمان': '🇴🇲',
    'البحرين': '🇧🇭', 'لبنان': '🇱🇧', 'اليمن': '🇾🇪', 'المغرب': '🇲🇦', 'الجزائر': '🇩🇿', 'تونس': '🇹🇳'
};

// الرفيق الشخصي
const COMPANION_MAP = {
    'p1': 'رفيق الشخصي/Cat Love Sticker by TutoTOONS - Find & Share on GIPHY.gif',
    'p2': 'رفيق الشخصي/Happy Dog Sticker by TutoTOONS - Find & Share on GIPHY.gif',
    'p3': 'رفيق الشخصي/Play Time Dog Sticker by Little Tikes - Find & Share on GIPHY.gif',
    'p4': 'رفيق الشخصي/Im Here Hello Sticker - Find & Share on GIPHY.gif',
    'p5': 'رفيق الشخصي/White Cat Love Sticker by TutoTOONS - Find & Share on GIPHY.gif',
    'p6': 'رفيق الشخصي/Happy Tom And Jerry Sticker by Cartoon Network Asia - Find & Share on GIPHY.gif',
    'p7': 'رفيق الشخصي/Mimmo Paper Higiênico Folha Dupla e Tripla.gif',
    'p8': 'رفيق الشخصي/تنزيل (10).gif',
    'p9': 'رفيق الشخصي/تنزيل (11).gif',
    'p10': 'رفيق الشخصي/Лисенок - Анимационные картинки - Красивые картинки анимации - Открытки لـلتهنئة.gif',
    'p11': 'رفيق الشخصي/15404186_gif (500×500).gif',
    'p12': 'رفيق الشخصي/تنزيل (13).gif',
    'p13': 'رفيق الشخصي/تنزيل (14).gif'
};

const getLvl = (xp) => Math.floor(Math.sqrt((xp || 0) / 100)) + 1;

// =============================================
// دوال مساعدة
// =============================================

window.fixAvatar = window.fixAvatar || function(avatar) {
    if (!avatar) return 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';
    if (avatar.includes('firebasestorage')) return avatar;
    if (avatar.startsWith('http')) return avatar;
    return 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';
};

window.mentionUser = function(name) {
    if (!messageInput) return;
    const currentText = messageInput.value || '';
    messageInput.value = currentText + `@${name} `;
    messageInput.focus();
};

function processMessageContent(text) {
    if (!text || typeof text !== 'string') return '';
    
    let processedText = text;
    
    // تلوين المنشن
    processedText = processedText.replace(/@(\S+)/g, '<span class="mention-tag" onclick="window.mentionUser(\'$1\'); event.stopPropagation();">@$1</span>');
    
    // محرك اليوتيوب
    const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const ytMatch = processedText.match(ytRegex);
    if (ytMatch) {
        const videoId = ytMatch[1];
        processedText = processedText.replace(ytRegex, `<div class="yt-embed-container"><iframe src="https://www.youtube.com/embed/${videoId}" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`);
    }
    
    return processedText;
}

// =============================================
// إضافة الرسائل
// =============================================

function appendMessageToContainer(msg, isTemp = false) {
    if (!messagesContainer || !msg) return;
    
    const isMe = msg.senderId === window.currentUser?.uid;
    const div = document.createElement('div');
    div.className = `message-wrapper ${isMe ? 'my-msg' : ''}`;
    if (isTemp) div.id = 'temp_' + msg.timestamp;

    const companionImg = msg.companion && COMPANION_MAP[msg.companion] ? 
        `<img src="${encodeURI(COMPANION_MAP[msg.companion])}" class="msg-companion-icon" loading="lazy">` : '';
    
    const lvlTag = `<span class="user-lvl-badge">Lv.${msg.senderLvl || 1}</span>`;
    const nationFlag = `<span class="nation-flag-tag">${NATION_FLAGS[msg.senderNation] || '🇮🇶'}</span>`;
    const nameHTML = `<span class="msg-name" onclick="window.mentionUser('${msg.senderName}')">${lvlTag}${nationFlag} <span class="u-display-name">${msg.senderName || 'مستخدم'}</span> ${companionImg}</span>`;
    const separator = `<div class="royal-v-line"></div>`;
    
    // صورة المستخدم مع onclick
    let avatarHTML = `<img src="${window.fixAvatar(msg.senderAvatar)}" class="sender-avatar" loading="lazy" onclick="window.showUserOptions('${msg.senderId}')">`;
    
    if (msg.activeFrame) {
        avatarHTML = `<div class="avatar-frame-container">
            <img src="${msg.activeFrame}" class="user-frame frame-anim" loading="lazy">
            <img src="${window.fixAvatar(msg.senderAvatar)}" class="sender-avatar framed" loading="lazy" onclick="window.showUserOptions('${msg.senderId}')">
        </div>`;
    }

    if (msg.type === 'magic-scroll') {
        div.innerHTML = `<div class="message scroll-message-box">
            <div class="msg-header">${avatarHTML}${separator}${nameHTML}</div>
            <div class="scroll-body">
                <img src="${msg.imageUrl}" class="scroll-img-main" loading="lazy" onclick="window.open(this.src)">
                <div class="scroll-footer">📜 نُقش في ديوان المملكة</div>
            </div>
        </div>`;
    } else if (msg.type === 'voice-note') {
        div.innerHTML = `<div class="message voice-note-box">
            <div class="msg-header">${avatarHTML}${separator}${nameHTML}</div>
            <div class="voice-player-ui">
                <button class="play-voice-btn" onclick="handleVoiceAction('${msg.voiceData}', this)">
                    <i class="fas fa-play"></i>
                </button>
                <div class="voice-wave-anim"><span></span><span></span><span></span><span></span><span></span></div>
                <span style="font-size:9px; color:gold; margin-right:10px; font-weight:900;">بصمة صوتية ✨</span>
            </div>
        </div>`;
    } else {
        const messageContent = processMessageContent(msg.content || '');
        
        let activeBarClass = '';
        if (msg.senderId === window.currentUser?.uid) {
            activeBarClass = localStorage.getItem('guest_activeMsgBar') || window.userData?.activeMsgBar || msg.msgBar || '';
        } else {
            activeBarClass = msg.msgBar || '';
        }
        
        div.innerHTML = `<div class="message ${activeBarClass}">
            <div class="msg-header" style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                ${avatarHTML}${separator}${nameHTML}
            </div>
            <div class="msg-content-wrapper" style="background:transparent; border:none; padding:0;">
                <div class="msg-text" style="font-size:14px; font-weight:700;">${messageContent}</div>
            </div>
        </div>`;
    }

    messagesContainer.appendChild(div);
    
    const shouldScroll = messagesContainer.scrollHeight - messagesContainer.scrollTop - messagesContainer.clientHeight < 100;
    if (shouldScroll) messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// =============================================
// إرسال الرسائل
// =============================================

window.sendMessage = function() {
    if (!messageInput) return;
    
    const text = messageInput.value.trim();
    if (!text || !window.currentUser || !window.userData) {
        alert('❌ يجب تسجيل الدخول أولاً');
        return;
    }
    
    const myLvl = getLvl(window.userData.xp || 0);
    
    let activeMsgBar = window.userData.activeMsgBar || null;
    const guestBar = localStorage.getItem('guest_activeMsgBar');
    if (guestBar) activeMsgBar = guestBar;

    const tempId = 'temp_' + Date.now();
    const tempMessage = {
        senderId: window.currentUser.uid,
        senderName: window.userData.username || 'مستخدم',
        senderAvatar: window.userData.avatar || "",
        senderLvl: myLvl,
        senderNation: window.userData.nation || "العراق",
        rank: window.userData.rank || "رعية",
        companion: window.userData.activeCompanion || null,
        msgBar: activeMsgBar,
        activeFrame: window.userData.activeFrame || null,
        content: text,
        type: 'text',
        timestamp: Date.now(),
        temp: true
    };
    
    appendMessageToContainer(tempMessage, true);
    messageInput.value = '';

    db.ref(`messages/${roomId}`).push({
        senderId: window.currentUser.uid,
        senderName: window.userData.username || 'مستخدم',
        senderAvatar: window.userData.avatar || "",
        senderLvl: myLvl,
        senderNation: window.userData.nation || "العراق",
        rank: window.userData.rank || "رعية",
        companion: window.userData.activeCompanion || null,
        msgBar: activeMsgBar,
        activeFrame: window.userData.activeFrame || null,
        content: text,
        type: 'text',
        timestamp: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        document.getElementById(tempId)?.remove();
    }).catch(error => {
        console.error('❌ خطأ في إرسال الرسالة:', error);
        alert('فشل إرسال الرسالة');
    });
    
    db.ref(`users/${window.currentUser.uid}/xp`).transaction(xp => (xp || 0) + 10);
};

// =============================================
// تحميل الرسائل
// =============================================

function showLoadingIndicator() {
    let indicator = document.getElementById('loadingMoreMessages');
    if (!indicator) {
        indicator = document.createElement('div');
        indicator.id = 'loadingMoreMessages';
        indicator.className = 'loading-more';
        indicator.innerHTML = '<div class="spinner-small"></div> جاري تحميل المزيد...';
        messagesContainer.insertBefore(indicator, messagesContainer.firstChild);
    }
    indicator.style.display = 'flex';
}

function hideLoadingIndicator() {
    const indicator = document.getElementById('loadingMoreMessages');
    if (indicator) indicator.style.display = 'none';
}

function loadInitialMessages() {
    if (messagesLoaded || loadingMessages) return;
    loadingMessages = true;
    
    console.log('📥 جاري تحميل الرسائل...');
    showLoadingIndicator();
    
    db.ref(`messages/${roomId}`)
        .orderByChild('timestamp')
        .limitToLast(MESSAGES_BATCH_SIZE)
        .once('value', snapshot => {
            messagesContainer.innerHTML = '';
            
            const messages = [];
            snapshot.forEach(child => {
                messages.push({ key: child.key, ...child.val() });
            });
            
            console.log(`📨 تم تحميل ${messages.length} رسالة`);
            
            if (messages.length === 0) {
                const welcomeDiv = document.createElement('div');
                welcomeDiv.className = 'welcome-message';
                welcomeDiv.style.textAlign = 'center';
                welcomeDiv.style.padding = '50px 20px';
                welcomeDiv.style.color = 'gold';
                welcomeDiv.innerHTML = `
                    <i class="fas fa-crown" style="font-size: 50px; margin-bottom: 20px;"></i>
                    <h3>مرحباً بك في مملكة ابن هادي</h3>
                    <p>لا توجد رسائل بعد... ابدأ أنت بالمحادثة!</p>
                `;
                messagesContainer.appendChild(welcomeDiv);
            } else {
                messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                
                messages.forEach(msg => {
                    appendMessageToContainer(msg);
                    messageCache.push(msg);
                });
                
                lastMessageTimestamp = messages[messages.length - 1]?.timestamp;
            }
            
            messagesLoaded = true;
            loadingMessages = false;
            hideLoadingIndicator();
            
            setTimeout(() => {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }, 100);
        })
        .catch(error => {
            console.error('❌ خطأ في تحميل الرسائل:', error);
            loadingMessages = false;
            hideLoadingIndicator();
            
            messagesContainer.innerHTML = `
                <div class="error-message" style="text-align:center; padding:50px; color:#ff4757;">
                    <i class="fas fa-exclamation-triangle" style="font-size:50px; margin-bottom:20px;"></i>
                    <h3>فشل تحميل الرسائل</h3>
                    <p>يرجى التحقق من اتصالك والمحاولة مرة أخرى</p>
                </div>
            `;
        });
}

function listenForNewMessages() {
    db.ref(`messages/${roomId}`)
        .orderByChild('timestamp')
        .startAt(Date.now())
        .on('child_added', snap => {
            const msg = snap.val();
            if (!msg) return;
            
            console.log('📬 رسالة جديدة:', msg);
            
            if (msg.senderId === window.currentUser?.uid) {
                document.getElementById('temp_' + msg.timestamp)?.remove();
            }
            
            appendMessageToContainer(msg);
            messageCache.push(msg);
        });
}

function loadOlderMessages() {
    if (!lastMessageTimestamp || loadingMessages || !messagesLoaded) return;
    
    loadingMessages = true;
    showLoadingIndicator();
    
    console.log('📤 تحميل رسائل أقدم...');
    
    db.ref(`messages/${roomId}`)
        .orderByChild('timestamp')
        .endAt(lastMessageTimestamp - 1)
        .limitToLast(MESSAGES_BATCH_SIZE)
        .once('value', snapshot => {
            const messages = [];
            snapshot.forEach(child => {
                messages.push({ key: child.key, ...child.val() });
            });
            
            if (messages.length > 0) {
                console.log(`📨 تم تحميل ${messages.length} رسالة أقدم`);
                
                const scrollHeight = messagesContainer.scrollHeight;
                
                messages.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                
                messages.forEach(msg => {
                    appendMessageToContainer(msg);
                    messageCache.unshift(msg);
                });
                
                lastMessageTimestamp = messages[0]?.timestamp;
                messagesContainer.scrollTop = messagesContainer.scrollHeight - scrollHeight;
            }
            
            loadingMessages = false;
            hideLoadingIndicator();
        })
        .catch(error => {
            console.error('❌ خطأ في تحميل الرسائل الأقدم:', error);
            loadingMessages = false;
            hideLoadingIndicator();
        });
}

messagesContainer?.addEventListener('scroll', () => {
    if (messagesContainer.scrollTop < 50 && messagesLoaded && !loadingMessages) {
        loadOlderMessages();
    }
});

// =============================================
// الصوت
// =============================================

window.handleVoiceAction = function(base64, btn) {
    if (!base64) return;
    
    if (currentPlayingAudio && currentPlayingBtn === btn) { 
        stopCurrentVoice(); 
        return; 
    }
    
    if (currentPlayingAudio) stopCurrentVoice();
    
    try {
        currentPlayingAudio = new Audio(base64);
        currentPlayingBtn = btn;
        btn.querySelector('i').className = 'fas fa-stop';
        
        const waveAnim = btn.parentElement.querySelector('.voice-wave-anim');
        if (waveAnim) waveAnim.classList.add('active');
        
        currentPlayingAudio.play();
        currentPlayingAudio.onended = () => stopCurrentVoice();
    } catch (e) {
        console.error('خطأ في تشغيل الصوت:', e);
    }
};

function stopCurrentVoice() {
    if (currentPlayingAudio) { 
        currentPlayingAudio.pause(); 
        currentPlayingAudio = null; 
    }
    if (currentPlayingBtn) {
        const icon = currentPlayingBtn.querySelector('i');
        if (icon) icon.className = 'fas fa-play';
        
        const waveAnim = currentPlayingBtn.parentElement?.querySelector('.voice-wave-anim');
        if (waveAnim) waveAnim.classList.remove('active');
        
        currentPlayingBtn = null;
    }
}

// =============================================
// أطياف الرسائل
// =============================================

window.updateActiveMsgBar = function(barClass) {
    localStorage.setItem('guest_activeMsgBar', barClass);
    
    if (window.currentUser?.uid) {
        db.ref(`users/${window.currentUser.uid}`).update({
            activeMsgBar: barClass
        }).then(() => {
            window.userData.activeMsgBar = barClass;
            console.log('✅ تم تحديث الطيف النشط:', barClass);
        });
    }
};

window.getCurrentMsgBar = function() {
    return localStorage.getItem('guest_activeMsgBar') || window.userData?.activeMsgBar || null;
};

// =============================================
// خيارات المستخدم
// =============================================

window.showUserOptions = function(userId) {
    if (!userId || !window.currentUser) {
        alert('❌ يجب تسجيل الدخول أولاً');
        return;
    }
    
    console.log('👤 عرض خيارات المستخدم:', userId);
    
    db.ref(`users/${userId}`).once('value', (snapshot) => {
        const userData = snapshot.val();
        if (!userData) {
            alert('❌ المستخدم غير موجود');
            return;
        }
        
        const modalContent = document.getElementById('userModalContent');
        if (!modalContent) return;
        
        const isMe = userId === window.currentUser.uid;
        const isFriend = window.friendsList?.includes(userId);
        const isBlocked = window.blockedUsers?.includes(userId);
        
        const userLevel = Math.floor(Math.sqrt((userData.xp || 0) / 100)) + 1;
        const joinDate = userData.joinDate ? new Date(userData.joinDate).toLocaleDateString('ar-EG') : 'غير معروف';
        const userRank = userData.rank || 'رعية';
        const userPoints = userData.points || 0;
        const userNation = userData.nation || 'العراق';
        const nationFlag = NATION_FLAGS[userNation] || '🇮🇶';
        
        let html = `
            <div style="text-align: center; padding: 20px;">
                <div style="position: relative; display: inline-block; margin-bottom: 15px;">
                    <img src="${window.fixAvatar(userData.avatar)}" 
                         style="width: 100px; height: 100px; border-radius: 20px; border: 3px solid gold; object-fit: cover;"
                         onerror="this.src='https://cdn-icons-png.flaticon.com/512/3135/3135715.png'">
                    ${userData.activeFrame ? 
                        `<img src="${userData.activeFrame}" style="position: absolute; inset: -15px; width: 130px; height: 130px; pointer-events: none;">` 
                        : ''}
                </div>
                
                <h3 style="color: gold; margin: 10px 0 5px; font-size: 20px;">${userData.username || 'مستخدم'}</h3>
                
                <div style="display: flex; justify-content: center; gap: 15px; margin: 15px 0; flex-wrap: wrap;">
                    <span style="background: rgba(255,215,0,0.1); padding: 5px 15px; border-radius: 20px; border: 1px solid gold;">
                        <i class="fas fa-crown" style="color: gold;"></i> ${userRank}
                    </span>
                    <span style="background: rgba(255,215,0,0.1); padding: 5px 15px; border-radius: 20px; border: 1px solid gold;">
                        <i class="fas fa-star" style="color: gold;"></i> مستوى ${userLevel}
                    </span>
                </div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 15px 0;">
                    <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 10px;">
                        <div style="color: gold; font-size: 12px;">البلد</div>
                        <div style="color: white; font-size: 16px;">${nationFlag} ${userNation}</div>
                    </div>
                    <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 10px;">
                        <div style="color: gold; font-size: 12px;">النقاط</div>
                        <div style="color: white; font-size: 16px;">${userPoints.toLocaleString()}</div>
                    </div>
                    <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 10px;">
                        <div style="color: gold; font-size: 12px;">الخبرة</div>
                        <div style="color: white; font-size: 16px;">${userData.xp || 0}</div>
                    </div>
                    <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 10px;">
                        <div style="color: gold; font-size: 12px;">تاريخ الانضمام</div>
                        <div style="color: white; font-size: 14px;">${joinDate}</div>
                    </div>
                </div>
                
                ${userData.bio ? `
                    <div style="background: rgba(255,215,0,0.05); padding: 12px; border-radius: 15px; margin: 15px 0; border: 1px solid rgba(255,215,0,0.2);">
                        <i class="fas fa-quote-right" style="color: gold; opacity: 0.5;"></i>
                        <p style="color: #ddd; margin: 5px 0;">${userData.bio}</p>
                    </div>
                ` : ''}
                
                <div style="display: flex; gap: 10px; justify-content: center; margin-top: 20px; flex-wrap: wrap;">
        `;
        
        if (!isMe) {
            html += `
                <button onclick="window.startPrivateChat('${userId}', '${userData.username}')" 
                        style="background: gold; color: black; border: none; padding: 10px 15px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-envelope"></i> مراسلة خاصة
                </button>
                
                <button onclick="window.toggleFriend('${userId}')" 
                        style="background: ${isFriend ? '#ff4757' : '#2ed573'}; color: white; border: none; padding: 10px 15px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-${isFriend ? 'user-minus' : 'user-plus'}"></i> 
                    ${isFriend ? 'إزالة صديق' : 'إضافة صديق'}
                </button>
                
                <button onclick="window.toggleBlock('${userId}')" 
                        style="background: ${isBlocked ? '#2ed573' : '#ff4757'}; color: white; border: none; padding: 10px 15px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-${isBlocked ? 'check' : 'ban'}"></i> 
                    ${isBlocked ? 'إلغاء الحظر' : 'حظر'}
                </button>
                
                <button onclick="window.mentionUser('${userData.username}')" 
                        style="background: #8e44ad; color: white; border: none; padding: 10px 15px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-at"></i> منشن
                </button>
                
                <button onclick="window.sendGift('${userId}')" 
                        style="background: #e84342; color: white; border: none; padding: 10px 15px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-gift"></i> إرسال هدية
                </button>
            `;
        } else {
            html += `
                <button onclick="window.location.href='profile.html'" 
                        style="background: gold; color: black; border: none; padding: 10px 25px; border-radius: 10px; cursor: pointer; font-weight: bold; display: flex; align-items: center; gap: 5px;">
                    <i class="fas fa-user-edit"></i> تعديل الملف الشخصي
                </button>
            `;
        }
        
        html += `
                </div>
                <button onclick="document.getElementById('userOptionsModal').style.display='none'" 
                        style="background: transparent; color: gold; border: 1px solid gold; padding: 8px 20px; border-radius: 10px; cursor: pointer; margin-top: 15px; width: 100%;">
                    إغلاق
                </button>
            </div>
        `;
        
        modalContent.innerHTML = html;
        
        const modal = document.getElementById('userOptionsModal');
        if (modal) modal.style.display = 'flex';
        
    }).catch(error => {
        console.error('❌ خطأ في جلب بيانات المستخدم:', error);
        alert('فشل تحميل بيانات المستخدم');
    });
};

// =============================================
// دوال مساعدة للخيارات
// =============================================

window.startPrivateChat = function(userId, username) {
    console.log('💬 بدء محادثة خاصة مع:', username);
    document.getElementById('userOptionsModal').style.display = 'none';
    
    const inboxModal = document.getElementById('privateInboxModal');
    if (inboxModal) {
        inboxModal.style.display = 'flex';
        if (window.openPrivateChatWith) window.openPrivateChatWith(userId, username);
    }
};

window.toggleFriend = function(userId) {
    console.log('👥 تبديل حالة الصداقة:', userId);
    
    if (!window.friendsList) window.friendsList = [];
    
    if (window.friendsList.includes(userId)) {
        window.friendsList = window.friendsList.filter(id => id !== userId);
        db.ref(`users/${window.currentUser.uid}/friends/${userId}`).remove()
            .then(() => {
                alert('✅ تم إزالة المستخدم من الأصدقاء');
                document.getElementById('userOptionsModal').style.display = 'none';
            });
    } else {
        window.friendsList.push(userId);
        db.ref(`users/${window.currentUser.uid}/friends/${userId}`).set({
            friendId: userId,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        }).then(() => {
            alert('✅ تم إضافة المستخدم إلى الأصدقاء');
            document.getElementById('userOptionsModal').style.display = 'none';
        });
    }
};

window.toggleBlock = function(userId) {
    console.log('🚫 تبديل حالة الحظر:', userId);
    
    if (!window.blockedUsers) window.blockedUsers = [];
    
    if (window.blockedUsers.includes(userId)) {
        window.blockedUsers = window.blockedUsers.filter(id => id !== userId);
        db.ref(`users/${window.currentUser.uid}/blocked/${userId}`).remove()
            .then(() => {
                alert('✅ تم إلغاء حظر المستخدم');
                document.getElementById('userOptionsModal').style.display = 'none';
            });
    } else {
        window.blockedUsers.push(userId);
        db.ref(`users/${window.currentUser.uid}/blocked/${userId}`).set({
            blockedId: userId,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        }).then(() => {
            alert('✅ تم حظر المستخدم');
            document.getElementById('userOptionsModal').style.display = 'none';
        });
    }
};

window.sendGift = function(userId) {
    console.log('🎁 إرسال هدية إلى:', userId);
    document.getElementById('userOptionsModal').style.display = 'none';
    
    const giftModal = document.getElementById('giftModal');
    if (giftModal) {
        giftModal.style.display = 'flex';
        if (window.loadGiftsForUser) window.loadGiftsForUser(userId);
    }
};

// =============================================
// تهيئة Firebase
// =============================================

function waitForFirebase() {
    return new Promise(resolve => {
        if (window.db && window.currentUser) {
            resolve();
        } else {
            const checkInterval = setInterval(() => {
                if (window.db && window.currentUser) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 500);
        }
    });
}

// =============================================
// بدء التشغيل
// =============================================

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 بدء تشغيل محرك الدردشة...');
    
    await waitForFirebase();
    
    setTimeout(() => loadInitialMessages(), 1000);
    setTimeout(() => listenForNewMessages(), 1500);
});

window.addEventListener('roomChanged', () => {
    messagesLoaded = false;
    lastMessageTimestamp = null;
    messageCache = [];
    loadInitialMessages();
});

// =============================================
// 35+ طيف 3D وعادي ومميز - CSS كامل
// =============================================

const style = document.createElement('style');
style.textContent = `
    /* ===== التنسيقات الأساسية ===== */
    .msg-name { 
        display: inline-flex; 
        align-items: center; 
        gap: 6px; 
        cursor: pointer; 
        transition: 0.2s; 
        white-space: nowrap; 
    }
    
    .u-display-name { 
        font-weight: 900; 
        color: inherit; 
        font-size: 13px; 
    }
    
    .user-lvl-badge { 
        background: linear-gradient(135deg, #ffd700, #b8860b); 
        color: #000; 
        font-size: 8px; 
        font-weight: 900; 
        padding: 2px 6px; 
        border-radius: 6px; 
        box-shadow: 0 0 8px gold; 
        border: 0.5px solid #fff; 
        flex-shrink: 0; 
    }
    
    .nation-flag-tag { 
        font-size: 14px; 
        filter: drop-shadow(0 0 5px rgba(255,255,255,0.2)); 
        flex-shrink: 0; 
    }
    
    .msg-companion-icon { 
        width: 30px; 
        height: 30px; 
        object-fit: contain; 
        filter: drop-shadow(0 0 5px gold); 
        flex-shrink: 0; 
    }
    
    .royal-v-line { 
        width: 1.5px; 
        height: 25px; 
        background: linear-gradient(to bottom, transparent, gold, transparent); 
        margin: 0 5px; 
        opacity: 0.6; 
        flex-shrink: 0; 
    }
    
    .sender-avatar { 
        width: 40px; 
        height: 40px; 
        border-radius: 10px; 
        border: 1.5px solid gold; 
        object-fit: cover; 
        flex-shrink: 0; 
        cursor: pointer; 
        transition: all 0.2s;
    }
    
    .sender-avatar:hover { 
        transform: scale(1.05); 
        box-shadow: 0 0 15px gold; 
    }
    
    .avatar-frame-container { 
        position: relative; 
        width: 45px; 
        height: 45px; 
        display: flex; 
        align-items: center; 
        justify-content: center; 
        flex-shrink: 0; 
    }
    
    .user-frame { 
        position: absolute; 
        inset: -10px; 
        width: 65px; 
        height: 65px; 
        z-index: 2; 
        pointer-events: none; 
    }
    
    .sender-avatar.framed { 
        width: 36px; 
        height: 36px; 
        border: none; 
        z-index: 1; 
        border-radius: 8px; 
    }
    
    .yt-embed-container { 
        position: relative; 
        width: 100%; 
        max-width: 320px; 
        padding-bottom: 56.25%; 
        height: 0; 
        margin-top: 15px; 
        border-radius: 20px; 
        overflow: hidden; 
        border: 2px solid gold; 
    }
    
    .yt-embed-container iframe { 
        position: absolute; 
        top: 0; 
        left: 0; 
        width: 100%; 
        height: 100%; 
    }
    
    .mention-tag { 
        color: #ff4757 !important; 
        font-weight: 900; 
        cursor: pointer; 
        text-shadow: 0 0 10px rgba(255, 71, 87, 0.5); 
        transition: all 0.2s;
    }
    
    .mention-tag:hover { 
        background: #ff4757; 
        color: #000 !important; 
        border-radius: 15px; 
        padding: 2px 8px; 
    }
    
    /* مؤشرات التحميل */
    .loading-more {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 15px;
        color: gold;
        font-weight: 900;
        background: rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(10px);
        border-radius: 15px;
        margin: 10px;
    }
    
    .spinner-small {
        width: 20px;
        height: 20px;
        border: 2px solid rgba(255, 215, 0, 0.3);
        border-top-color: gold;
        border-radius: 50%;
        animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
        to { transform: rotate(360deg); }
    }
    
    /* رسالة الترحيب */
    .welcome-message {
        text-align: center;
        padding: 50px 20px;
        color: gold;
        background: rgba(0,0,0,0.3);
        border-radius: 30px;
        margin: 20px;
    }
    
    .welcome-message i {
        font-size: 50px;
        margin-bottom: 20px;
        animation: crownGlow 2s infinite;
    }
    
    @keyframes crownGlow {
        0%, 100% { filter: drop-shadow(0 0 10px gold); }
        50% { filter: drop-shadow(0 0 30px gold); }
    }
    
    /* ===== الأطياف الأساسية (10) ===== */
    .bar-gold { 
        background: linear-gradient(45deg, #8b6b00, #ffd700, #8b6b00, #ffd700) !important; 
        color: #000 !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-ruby { 
        background: linear-gradient(45deg, #600, #ff4757, #600, #ff6b81) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-emerald { 
        background: linear-gradient(45deg, #004d22, #2ed573, #004d22, #7bed9f) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-ocean { 
        background: linear-gradient(45deg, #00008b, #1e90ff, #00008b, #70a1ff) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-purple { 
        background: linear-gradient(45deg, #4b0082, #bc13fe, #4b0082, #d980fa) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-sunset { 
        background: linear-gradient(45deg, #ff4500, #ff0080, #ff4500, #ff6b6b) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-diamond { 
        background: linear-gradient(45deg, #777, #ffffff, #777, #e6e6e6) !important; 
        color: #000 !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-midnight { 
        background: linear-gradient(45deg, #000, #333, #000, #1e272e) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-lava { 
        background: linear-gradient(45deg, #8b0000, #ff4500, #8b0000, #ff6348) !important; 
        color: #fff !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }
    
    .bar-electric { 
        background: linear-gradient(45deg, #00008b, #00ffff, #00008b, #4bcffa) !important; 
        color: #000 !important; 
        animation: shimmer 3s infinite !important; 
        background-size: 200% 200% !important;
    }

    /* ===== أطياف 3D متقدمة (11) ===== */
    .bar-3d-neon { 
        background: conic-gradient(from 90deg at 50% 50%, #ff0000, #ff00ff, #00ffff, #ff0000) !important; 
        color: white !important; 
        animation: rotate3d 4s linear infinite !important; 
        text-shadow: 0 0 10px white !important; 
    }
    
    .bar-3d-hologram { 
        background: repeating-linear-gradient(45deg, rgba(0,255,255,0.3) 0px, rgba(255,0,255,0.3) 10px, rgba(0,255,255,0.3) 20px) !important; 
        color: white !important; 
        animation: hologram 2s linear infinite !important; 
        border: 2px solid cyan !important; 
    }
    
    .bar-3d-crystal { 
        background: radial-gradient(circle at 30% 50%, rgba(255,255,255,0.8), rgba(0,255,255,0.3), rgba(255,0,255,0.3)) !important; 
        color: black !important; 
        backdrop-filter: blur(5px) !important; 
        border: 2px solid white !important; 
    }
    
    .bar-3d-galaxy { 
        background: radial-gradient(circle at 50% 50%, #000, #4a00e0, #8e2de2) !important; 
        color: white !important; 
        animation: galaxySpin 20s linear infinite !important; 
        border: 2px solid purple !important; 
    }
    
    .bar-3d-fire { 
        background: radial-gradient(circle at 50% 50%, #ff0000, #ff8c00, #ffd700) !important; 
        color: black !important; 
        animation: fireFlicker 0.5s ease infinite !important; 
    }
    
    .bar-3d-ice { 
        background: radial-gradient(circle at 50% 50%, #00ffff, #4169e1, #00008b) !important; 
        color: white !important; 
        animation: iceGlow 2s ease infinite !important; 
        border: 2px solid #00ffff !important; 
    }
    
    .bar-3d-thunder { 
        background: linear-gradient(45deg, #000, #ffd700, #000, #ffd700) !important; 
        color: white !important; 
        animation: thunder 1s linear infinite !important; 
    }
    
    .bar-3d-rainbow { 
        background: linear-gradient(90deg, red, orange, yellow, green, blue, indigo, violet) !important; 
        color: black !important; 
        animation: rainbow 3s linear infinite !important; 
    }
    
    .bar-3d-space { 
        background: radial-gradient(circle at 50% 50%, #0f2027, #203a43, #2c5364) !important; 
        color: white !important; 
        position: relative !important; 
        overflow: hidden !important; 
    }
    
    .bar-3d-space::after {
        content: ''; 
        position: absolute; 
        inset: 0; 
        background: repeating-radial-gradient(circle at 50% 50%, white 0px, transparent 2px); 
        opacity: 0.3; 
        animation: stars 3s linear infinite; 
        pointer-events: none; 
    }
    
    .bar-3d-matrix { 
        background: radial-gradient(circle at 50% 50%, #000, #0f0) !important; 
        color: #0f0 !important; 
        border: 2px solid #0f0 !important; 
        text-shadow: 0 0 10px #0f0 !important; 
    }
    
    .bar-3d-royal { 
        background: radial-gradient(circle at 50% 50%, #ffd700, #b8860b, #8b4513) !important; 
        color: white !important; 
        animation: royalPulse 2s ease infinite !important; 
        border: 2px solid gold !important; 
    }

    /* ===== أطياف عادية مميزة (14) ===== */
    .bar-rose { 
        background: linear-gradient(45deg, #ff9a9e, #fad0c4) !important; 
        color: #000 !important; 
    }
    
    .bar-mint { 
        background: linear-gradient(45deg, #a8edea, #fed6e3) !important; 
        color: #000 !important; 
    }
    
    .bar-coral { 
        background: linear-gradient(45deg, #f78ca0, #fe9a8b) !important; 
        color: #000 !important; 
    }
    
    .bar-lavender { 
        background: linear-gradient(45deg, #c471f5, #fa71cd) !important; 
        color: #fff !important; 
    }
    
    .bar-peach { 
        background: linear-gradient(45deg, #ffecd2, #fcb69f) !important; 
        color: #000 !important; 
    }
    
    .bar-forest { 
        background: linear-gradient(45deg, #134e5e, #71b280) !important; 
        color: #fff !important; 
    }
    
    .bar-sky { 
        background: linear-gradient(45deg, #89f7fe, #66a6ff) !important; 
        color: #000 !important; 
    }
    
    .bar-blood { 
        background: linear-gradient(45deg, #cb2d3e, #ef473a) !important; 
        color: #fff !important; 
    }
    
    .bar-neon-pink { 
        background: #ff00ff !important; 
        color: #fff !important; 
        animation: neonBlink 1s infinite !important; 
    }
    
    .bar-neon-blue { 
        background: #00ffff !important; 
        color: #000 !important; 
        animation: neonBlink 1s infinite !important; 
    }
    
    .bar-neon-green { 
        background: #00ff00 !important; 
        color: #000 !important; 
        animation: neonBlink 1s infinite !important; 
    }
    
    .bar-chocolate { 
        background: linear-gradient(45deg, #3e1c00, #6b3e00) !important; 
        color: #fff !important; 
    }
    
    .bar-ocean-deep { 
        background: linear-gradient(45deg, #2c3e50, #3498db) !important; 
        color: #fff !important; 
    }
    
    .bar-silver { 
        background: linear-gradient(45deg, #bdc3c7, #ecf0f1) !important; 
        color: #000 !important; 
    }
    
    .bar-valentine { 
        background: linear-gradient(45deg, #ff6b6b, #ff8e8e) !important; 
        color: #fff !important; 
    }

    /* ===== أنيميشنات متقدمة ===== */
    @keyframes shimmer {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
    }
    
    @keyframes rotate3d {
        from { background-position: 0% 0%; }
        to { background-position: 200% 0%; }
    }
    
    @keyframes hologram {
        0% { background-position: 0% 0%; }
        100% { background-position: 100% 100%; }
    }
    
    @keyframes galaxySpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    
    @keyframes fireFlicker {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.8; }
    }
    
    @keyframes iceGlow {
        0%, 100% { box-shadow: 0 0 20px cyan; }
        50% { box-shadow: 0 0 40px blue; }
    }
    
    @keyframes thunder {
        0%, 100% { opacity: 1; }
        90% { opacity: 0.5; background: #ffd700; }
    }
    
    @keyframes rainbow {
        0% { background-position: 0% 50%; }
        100% { background-position: 200% 50%; }
    }
    
    @keyframes stars {
        from { transform: translateY(0); }
        to { transform: translateY(-20px); }
    }
    
    @keyframes royalPulse {
        0%, 100% { box-shadow: 0 0 20px gold; }
        50% { box-shadow: 0 0 50px gold; }
    }
    
    @keyframes neonBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
    }
    
    .message { 
        transition: all 0.3s ease; 
        border-radius: 25px !important; 
        padding: 15px !important; 
        margin-bottom: 15px !important; 
        background-size: 200% 200% !important;
    }
    
    .message:hover { 
        transform: translateX(5px); 
        box-shadow: 0 5px 25px rgba(255,215,0,0.4) !important;
    }
`;

// إضافة الـ style إلى الصفحة
document.head.appendChild(style);

console.log("✅ chat-logic.js - نسخة محسنة مع 35+ طيف 3D وعادي ومميز");
console.log("🎨 الأطياف المتوفرة: 10 أساسية + 11 ثلاثية الأبعاد + 14 مميزة = 35 طيف");
console.log("✅ نظام خيارات المستخدم جاهز - اضغط على صورة أي مستخدم");