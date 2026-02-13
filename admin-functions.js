// وظائف الإدارة والتحكم في الغرفة

// تنظيف رسائل الغرفة
function clearRoomMessages() {
    if (!isAdmin && !isRoomOwner) return;
    
    if (confirm("هل أنت متأكد من حذف جميع الرسائل في هذه الغرفة؟")) {
        firebase.database().ref(`messages/${roomId}`).remove()
            .then(() => {
                showNotification("تم تنظيف الغرفة بنجاح", "success");
            })
            .catch(error => {
                console.error("Error clearing messages:", error);
                showNotification("فشل في تنظيف الغرفة", "error");
            });
    }
}

// طرد مستخدم
function kickUser() {
    if (!selectedUserId) return;
    if (!isAdmin && !isModerator) return;

    if (confirm(`هل أنت متأكد من طرد ${selectedUserData.username}؟`)) {
        firebase.database().ref(`rooms/${roomId}/kickedUsers/${selectedUserId}`).set({
            kickedBy: currentUser.uid,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        }).then(() => {
            // إزالة المستخدم من قائمة المتواجدين
            firebase.database().ref(`rooms/${roomId}/users/${selectedUserId}`).remove();
            showNotification(`تم طرد ${selectedUserData.username}`, "success");
            closeUserOptions();
        });
    }
}

// تغيير رتبة المستخدم (مدير)
function toggleAdminStatus() {
    if (!isRoomOwner) {
        showNotification("فقط مالك الغرفة يمكنه تعيين المدراء", "error");
        return;
    }
    
    const newStatus = !selectedUserData.isAdmin;
    firebase.database().ref(`users/${selectedUserId}/isAdmin`).set(newStatus)
        .then(() => {
            showNotification(newStatus ? "تم التعيين كمدير" : "تمت إزالة صلاحيات المدير", "success");
            closeUserOptions();
        });
}

// تغيير رتبة المستخدم (مساعد)
function toggleModeratorStatus() {
    if (!isAdmin && !isRoomOwner) return;
    
    const newStatus = !selectedUserData.isModerator;
    firebase.database().ref(`users/${selectedUserId}/isModerator`).set(newStatus)
        .then(() => {
            showNotification(newStatus ? "تم التعيين كمساعد" : "تمت إزالة صلاحيات المساعد", "success");
            closeUserOptions();
        });
}

// تغيير رتبة المستخدم (VIP)
function toggleVIPStatus() {
    if (!isAdmin && !isRoomOwner) return;
    
    const newStatus = !selectedUserData.isVIP;
    firebase.database().ref(`users/${selectedUserId}/isVIP`).set(newStatus)
        .then(() => {
            showNotification(newStatus ? "تم التعيين كـ VIP" : "تمت إزالة صلاحيات VIP", "success");
            closeUserOptions();
        });
}

// إرسال رسالة تحكم (إعلان)
function sendControlMessage() {
    const message = prompt("أدخل رسالة الإعلان:");
    if (message && message.trim() !== "") {
        firebase.database().ref(`messages/${roomId}`).push({
            system: true,
            text: message,
            type: "announcement",
            timestamp: firebase.database.ServerValue.TIMESTAMP
        }).then(() => {
            showNotification("تم إرسال الإعلان", "success");
        });
    }
}

// التحقق من صلاحيات المستخدم الحالي عند الدخول للغرفة
function checkMyPermissions() {
    if (!currentUser) return;
    
    const userRef = firebase.database().ref(`users/${currentUser.uid}`);
    userRef.on('value', (snapshot) => {
        const data = snapshot.val();
        if (data) {
            window.isAdmin = data.isAdmin || false;
            window.isModerator = data.isModerator || false;
            window.isVIP = data.isVIP || false;
            
            // تحديث واجهة الإدارة
            const adminBtn = document.getElementById('adminPanelBtn');
            if (adminBtn) {
                adminBtn.style.display = (window.isAdmin || window.isRoomOwner) ? 'flex' : 'none';
            }
        }
    });
}

// استدعاء التحقق
checkMyPermissions();