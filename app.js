
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const memberName = document.querySelector(".member-name");
const memberPoints = document.querySelector(".points");
const photoGallery = document.querySelector("#photo-gallery");

const tierPrices = {
  1: 1000,
  2: 3000,
  3: 5000,
  4: 10000,
};

let memberToken = "";
let currentMember = null;

function renderMember() {
  if (!currentMember) return;

  memberName.textContent = `${currentMember.name}님`;
  memberPoints.textContent =
    `${currentMember.points.toLocaleString("ko-KR")} P`;

  document.querySelectorAll(".card").forEach((card) => {
    const button = card.querySelector(".buy[data-tier]");
    const lock = card.querySelector(".lock");

    if (!button || !lock) return;

    const targetTier = Number(button.dataset.tier);

    if (currentMember.tier >= targetTier) {
      lock.textContent = "✅ 이용 가능";
      button.textContent =
        currentMember.tier === targetTier ? "현재 이용 중" : "이용 가능";
      button.disabled = true;
    } else {
      lock.textContent = "🔒 구독이 필요합니다";
      button.textContent = "멤버십 선택";
      button.disabled = false;
    }
  });
}


// 사진 댓글 불러오기
async function loadPhotoComments(photoId, section) {
  const list = section.querySelector(".comment-list");
  list.textContent = "댓글을 불러오는 중...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/photo-comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          token: memberToken,
          photo_id: photoId,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "댓글 조회 실패");
    }

    list.replaceChildren();

    if (!result.comments || result.comments.length === 0) {
      const empty = document.createElement("p");
      empty.className = "comment-empty";
      empty.textContent = "아직 댓글이 없습니다. 첫 댓글을 남겨보세요!";
      list.appendChild(empty);
      return;
    }

    result.comments.forEach((comment) => {
      const item = document.createElement("div");
      item.className = "comment-item";

      const author = document.createElement("div");
      author.className = "comment-author";
      author.textContent = comment.member_name || "회원";

      const content = document.createElement("div");
      content.className = "comment-content";
      content.textContent = comment.content;

      const time = document.createElement("div");
      time.className = "comment-time";
      time.textContent = new Date(comment.created_at)
        .toLocaleString("ko-KR");

      item.append(author, content, time);
      list.appendChild(item);
    });
  } catch (error) {
    list.textContent = "댓글을 불러오지 못했습니다.";
    console.error("댓글 조회 오류:", error);
  }
}

// 사진 댓글 작성
async function submitPhotoComment(photoId, input, button, section) {
  const content = input.value.trim();

  if (!content) {
    alert("댓글 내용을 입력해 주세요.");
    return;
  }

  if (content.length > 1000) {
    alert("댓글은 1000자까지 작성할 수 있습니다.");
    return;
  }

  button.disabled = true;
  button.textContent = "...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/photo-comment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          token: memberToken,
          photo_id: photoId,
          content,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "댓글 작성에 실패했습니다.");
    }

    input.value = "";
    await loadPhotoComments(photoId, section);
  } catch (error) {
    alert(error.message);
    console.error("댓글 작성 오류:", error);
  } finally {
    button.disabled = false;
    button.textContent = "등록";
  }
}

// 사진 불러오기
async function loadPhotos() {
  photoGallery.textContent = "사진을 불러오는 중입니다...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/member-photos`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ token: memberToken }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "사진을 불러오지 못했습니다.");
    }

    photoGallery.replaceChildren();

    if (!result.photos || result.photos.length === 0) {
      photoGallery.textContent =
        "아직 공개된 사진이 없습니다. 조금만 기다려 주세요.";
      return;
    }

    result.photos.forEach((photo) => {
      const card = document.createElement("div");
      card.className = "card";

      const image = document.createElement("img");
      image.src = photo.image_url;
      image.alt = photo.title;
      image.loading = "lazy";
      image.style.width = "100%";
      image.style.aspectRatio = "4 / 3";
      image.style.objectFit = "cover";
      image.style.borderRadius = "8px";

      const title = document.createElement("h3");
      title.textContent = photo.title;

      const caption = document.createElement("p");
      caption.className = "description";
      caption.textContent = photo.caption || "";

      // 댓글 영역
      const commentSection = document.createElement("div");
      commentSection.className = "photo-comments";

      const commentTitle = document.createElement("h4");
      commentTitle.textContent = "💬 댓글";

      const commentList = document.createElement("div");
      commentList.className = "comment-list";

      const editor = document.createElement("div");
      editor.className = "comment-editor";

      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 1000;
      input.placeholder = "댓글을 작성해 주세요.";

      const submitButton = document.createElement("button");
      submitButton.type = "button";
      submitButton.textContent = "등록";

      submitButton.addEventListener("click", () => {
        submitPhotoComment(
          photo.id,
          input,
          submitButton,
          commentSection
        );
      });

      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          submitPhotoComment(
            photo.id,
            input,
            submitButton,
            commentSection
          );
        }
      });

      editor.append(input, submitButton);
      commentSection.append(commentTitle, commentList, editor);

      card.append(image, title, caption, commentSection);
      photoGallery.appendChild(card);

      loadPhotoComments(photo.id, commentSection);
    });
  } catch (error) {
    photoGallery.textContent = "사진을 불러오지 못했습니다.";
    console.error("사진 불러오기 오류:", error.message);
  }
}


async function loadMember() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const urlToken = params.get("token");

  // 개인 링크로 처음 접속했다면 토큰 저장
  if (urlToken) {
    memberToken = urlToken;
    sessionStorage.setItem("minji_member_token", memberToken);

    // 주소창에서 토큰 제거
    window.history.replaceState({}, "", window.location.pathname);
  } else {
    // 새로고침했다면 저장된 토큰 사용
    memberToken = sessionStorage.getItem("minji_member_token") || "";
  }

  if (!memberToken) {
    memberName.textContent = "개인 접속 링크로 입장해 주세요";
    memberPoints.textContent = "확인 대기 중";

    document.querySelectorAll(".buy[data-tier]").forEach((button) => {
      button.disabled = true;
    });

    photoGallery.textContent = "개인 접속 링크로 입장해 주세요.";
    return;
  }

  memberName.textContent = "회원 정보 확인 중...";
  memberPoints.textContent = "...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/member-access`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ token: memberToken }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || "회원 인증에 실패했습니다.");
    }

currentMember = result.member;
renderMember();

// 민지 채팅창 표시 및 메시지 불러오기
const chatSection = document.querySelector("#chat-section");
if (chatSection) {
  chatSection.style.display = "block";
}

await loadChatMessages();
await loadPhotos();

    console.log("회원 인증 성공!");
  } catch (error) {
    // 인증 실패한 토큰은 저장소에서 제거
    sessionStorage.removeItem("minji_member_token");
    memberToken = "";
    currentMember = null;

    memberName.textContent = "접속할 수 없습니다";
    memberPoints.textContent = "인증 실패";
    photoGallery.textContent = "회원 인증이 필요합니다.";

    document.querySelectorAll(".buy[data-tier]").forEach((button) => {
      button.disabled = true;
    });

    console.error("회원 인증 오류:", error.message);
  }
}


// 멤버십 구매
async function purchaseTier(targetTier, button) {
  if (!currentMember || !memberToken) {
    alert("먼저 개인 접속 링크로 입장해 주세요.");
    return;
  }

  const currentPrice = tierPrices[currentMember.tier] || 0;
  const targetPrice = tierPrices[targetTier];
  const difference = targetPrice - currentPrice;

  if (difference <= 0) {
    alert("이미 이용할 수 있는 등급입니다.");
    return;
  }

  if (currentMember.points < difference) {
    alert("포인트가 부족합니다.");
    return;
  }

  const tierNames = {
    1: "기본팬",
    2: "열성팬",
    3: "VIP",
    4: "회장님",
  };

  const confirmed = confirm(
    `${tierNames[targetTier]} 등급을 구매할까요?\n\n` +
    `결제 포인트: ${difference.toLocaleString("ko-KR")} P\n` +
    `구매 후 잔액: ${(currentMember.points - difference).toLocaleString("ko-KR")} P`
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "구매 처리 중...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/purchase-tier`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          token: memberToken,
          target_tier: targetTier,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || result.error || "구매에 실패했습니다."
      );
    }

    currentMember.tier = result.new_tier;
    currentMember.points = result.remaining_points;

    renderMember();

    alert(
      `${tierNames[targetTier]} 구매가 완료되었습니다!\n` +
      `차감 포인트: ${result.points_paid.toLocaleString("ko-KR")} P`
    );

    // 등급이 올라갔으므로 새 권한으로 사진 다시 불러오기
    await loadPhotos();
  } catch (error) {
    alert(error.message);
    renderMember();
    console.error("구매 오류:", error);
  }
}

// 구매 버튼 연결
document.querySelectorAll(".buy[data-tier]").forEach((button) => {
  button.addEventListener("click", () => {
    const targetTier = Number(button.dataset.tier);
    purchaseTier(targetTier, button);
  });
});

loadMember();

// ================================
// 관리자 로그인 및 사진 업로드
// ================================

const adminSupabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const adminLoginButton = document.querySelector("#admin-login");
const adminEmail = document.querySelector("#admin-email");
const adminPassword = document.querySelector("#admin-password");
const adminMessage = document.querySelector("#admin-message");
const uploadArea = document.querySelector("#upload-area");
const photoUploadButton = document.querySelector("#photo-upload");

function showAdminMessage(message) {
  adminMessage.textContent = message;
}


async function loadAdminPhotos() {
  const list = document.querySelector("#admin-photo-list");
  list.textContent = "사진 목록을 불러오는 중...";

  try {
    const { data: photos, error } = await adminSupabase
      .from("photos")
      .select("id, title, caption, storage_path, min_tier, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.replaceChildren();

    if (!photos || photos.length === 0) {
      list.textContent = "등록된 사진이 없습니다.";
      return;
    }

    const tierNames = {
      1: "기본팬",
      2: "열성팬",
      3: "VIP",
      4: "회장님",
    };

    for (const photo of photos) {
      const card = document.createElement("div");
      card.className = "card";
      card.style.marginBottom = "20px";

      const { data } = await adminSupabase.storage
        .from("secret-photos")
        .createSignedUrl(photo.storage_path, 300);

      if (data?.signedUrl) {
        const image = document.createElement("img");
        image.src = data.signedUrl;
        image.alt = photo.title;
        image.style.width = "100%";
        image.style.maxWidth = "300px";
        image.style.borderRadius = "8px";
        card.appendChild(image);
      }

      const title = document.createElement("h3");
      title.textContent = photo.title;

      const caption = document.createElement("p");
      caption.textContent = photo.caption || "";

      const tier = document.createElement("p");
      tier.textContent = `공개 등급: ${tierNames[photo.min_tier]}`;

      const editButton = document.createElement("button");
      editButton.className = "buy";
      editButton.textContent = "수정";

      editButton.addEventListener("click", async () => {
        const newTitle = prompt("사진 제목", photo.title);
        if (newTitle === null) return;

        const newCaption = prompt("사진 설명", photo.caption || "");
        if (newCaption === null) return;

        const newTier = prompt(
          "공개 등급을 숫자로 입력하세요.\n1 기본팬 / 2 열성팬 / 3 VIP / 4 회장님",
          String(photo.min_tier)
        );

        if (newTier === null) return;

        const tierNumber = Number(newTier);

        if (
          !newTitle.trim() ||
          ![1, 2, 3, 4].includes(tierNumber)
        ) {
          alert("제목과 공개 등급을 올바르게 입력해 주세요.");
          return;
        }

        const { error } = await adminSupabase
          .from("photos")
          .update({
            title: newTitle.trim(),
            caption: newCaption.trim(),
            min_tier: tierNumber,
          })
          .eq("id", photo.id);

        if (error) {
          alert("수정 실패: " + error.message);
          return;
        }

        alert("사진 정보가 수정됐습니다!");
        await loadAdminPhotos();
      });

      const deleteButton = document.createElement("button");
      deleteButton.className = "buy";
      deleteButton.textContent = "삭제";

      deleteButton.addEventListener("click", async () => {
        const confirmed = confirm(
          `"${photo.title}" 사진을 정말 삭제할까요?\n삭제 후 복구할 수 없습니다.`
        );

        if (!confirmed) return;

        deleteButton.disabled = true;

        try {
          const { error: rowError } = await adminSupabase
            .from("photos")
            .delete()
            .eq("id", photo.id);

          if (rowError) throw rowError;

          const { error: storageError } = await adminSupabase.storage
            .from("secret-photos")
            .remove([photo.storage_path]);

          if (storageError) {
            alert("사진 기록은 삭제됐지만 저장 파일 삭제에 실패했습니다: " + storageError.message);
          } else {
            alert("사진이 삭제됐습니다!");
          }

          await loadAdminPhotos();
        } catch (error) {
          alert("삭제 실패: " + error.message);
          deleteButton.disabled = false;
        }
      });

      card.append(
        title,
        caption,
        tier,
        editButton,
        deleteButton
      );

      list.appendChild(card);
    }
  } catch (error) {
    list.textContent = "사진 목록을 불러오지 못했습니다.";
    console.error("관리자 사진 목록 오류:", error);
  }
}

async function loadAdminMembers() {
  const list = document.querySelector("#admin-member-list");
  list.textContent = "회원 목록을 불러오는 중...";

  try {
    const { data: members, error } = await adminSupabase
      .from("members")
      .select("id, display_name, points, tier")
      .order("display_name");

    if (error) throw error;

    list.replaceChildren();

    if (!members || members.length === 0) {
      list.textContent = "등록된 회원이 없습니다.";
      return;
    }

    const tierNames = {
      0: "미가입",
      1: "기본팬",
      2: "열성팬",
      3: "VIP",
      4: "회장님"
    };

    for (const member of members) {
      const card = document.createElement("div");
      card.className = "card";
      card.style.marginBottom = "15px";

      const name = document.createElement("h3");
      name.textContent = member.display_name;

      const points = document.createElement("p");
      points.textContent = `보유 포인트: ${member.points.toLocaleString()}P`;

      const tier = document.createElement("p");
      tier.textContent = `구독 등급: ${tierNames[member.tier] || "알 수 없음"}`;

      
      const addButton = document.createElement("button");
      addButton.className = "buy";
      addButton.textContent = "포인트 추가";

      addButton.addEventListener("click", async () => {
        const input = prompt("추가할 포인트를 입력하세요.");
        if (input === null) return;

        const amount = Number(input);

        if (!Number.isSafeInteger(amount) || amount <= 0) {
          alert("1 이상의 정수를 입력해 주세요.");
          return;
        }

        const reason = prompt("포인트 지급 사유를 입력하세요.", "관리자 포인트 지급");
        if (reason === null) return;

        const { data, error } = await adminSupabase.rpc(
          "admin_adjust_points",
          {
            p_member_id: member.id,
            p_amount: amount,
            p_reason: reason
          }
        );

        if (error) {
          alert("포인트 지급 실패: " + error.message);
          return;
        }

        alert(`지급 완료! 현재 포인트: ${data.new_points.toLocaleString()}P`);
        await loadAdminMembers();
        await loadAdminTransactions();
      });

      const subtractButton = document.createElement("button");
      subtractButton.className = "buy";
      subtractButton.textContent = "포인트 차감";

      subtractButton.addEventListener("click", async () => {
        const input = prompt("차감할 포인트를 입력하세요.");
        if (input === null) return;

        const amount = Number(input);

        if (!Number.isSafeInteger(amount) || amount <= 0) {
          alert("1 이상의 정수를 입력해 주세요.");
          return;
        }

        const reason = prompt("차감 사유를 입력하세요.", "관리자 포인트 차감");
        if (reason === null) return;

        const { data, error } = await adminSupabase.rpc(
          "admin_adjust_points",
          {
            p_member_id: member.id,
            p_amount: -amount,
            p_reason: reason
          }
        );

        if (error) {
          alert("포인트 차감 실패: " + error.message);
          return;
        }

        alert(`차감 완료! 현재 포인트: ${data.new_points.toLocaleString()}P`);
        await loadAdminMembers();
        await loadAdminTransactions();
      });

      card.append(
        name,
        points,
        tier,
        addButton,
        subtractButton
      );

      list.appendChild(card);

    }
  } catch (error) {
    list.textContent = "회원 목록을 불러오지 못했습니다.";
    console.error("회원 목록 오류:", error);
  }
}

async function loadAdminTransactions() {
  const list = document.querySelector("#admin-transaction-list");
  list.textContent = "거래 내역을 불러오는 중...";

  try {
    const { data: transactions, error } = await adminSupabase
      .from("point_transactions")
      .select("id, member_id, amount, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    const { data: members, error: memberError } = await adminSupabase
      .from("members")
      .select("id, display_name");

    if (memberError) throw memberError;

    const memberNames = {};
    for (const member of members) {
      memberNames[member.id] = member.display_name;
    }

    list.replaceChildren();

    if (!transactions || transactions.length === 0) {
      list.textContent = "아직 거래 내역이 없습니다.";
      return;
    }

    for (const transaction of transactions) {
      const item = document.createElement("div");
      item.className = "card";
      item.style.marginBottom = "12px";

      const name = document.createElement("h3");
      name.textContent =
        memberNames[transaction.member_id] || "알 수 없는 회원";

      const amount = document.createElement("p");
      const isAddition = transaction.amount > 0;

      amount.textContent =
        `${isAddition ? "+" : ""}${transaction.amount.toLocaleString()}P`;

      amount.style.color = isAddition ? "#d6b45c" : "#e58b8b";
      amount.style.fontWeight = "bold";

      const reason = document.createElement("p");
      reason.textContent = `사유: ${transaction.reason || "사유 없음"}`;

      const date = document.createElement("p");
      date.textContent = new Date(transaction.created_at).toLocaleString("ko-KR");

      date.style.color = "#a49b89";
      date.style.fontSize = "13px";

      item.append(name, amount, reason, date);
      list.appendChild(item);
    }
  } catch (error) {
    list.textContent = "거래 내역을 불러오지 못했습니다.";
    console.error("거래 내역 오류:", error);
  }
}


adminLoginButton.addEventListener("click", async () => {
  const email = adminEmail.value.trim();
  const password = adminPassword.value;

  if (!email || !password) {
    showAdminMessage("이메일과 비밀번호를 입력해 주세요.");
    return;
  }

  adminLoginButton.disabled = true;
  showAdminMessage("로그인 확인 중...");

  try {
    const { data, error } =
      await adminSupabase.auth.signInWithPassword({
        email,
        password,
      });

    if (error) throw error;

    const { data: admin, error: adminError } =
      await adminSupabase
        .from("admins")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

    if (adminError) throw adminError;

    if (!admin) {
      await adminSupabase.auth.signOut();
      throw new Error("관리자 권한이 없는 계정입니다.");
    }

uploadArea.style.display = "block";
showAdminMessage("관리자 로그인 성공! 사진을 업로드할 수 있습니다.");

await loadAdminChatMessages();
await loadAdminPhotos();
await loadAdminMembers();
await loadAdminTransactions();
  } catch (error) {
    showAdminMessage(error.message || "로그인에 실패했습니다.");
  } finally {
    adminLoginButton.disabled = false;
  }
});


// 사진 업로드
photoUploadButton.addEventListener("click", async () => {
  const title = document.querySelector("#photo-title").value.trim();
  const caption = document.querySelector("#photo-caption").value.trim();
  const minTier = Number(document.querySelector("#photo-tier").value);
  const fileInput = document.querySelector("#photo-file");
  const file = fileInput.files[0];

  if (!title || !file) {
    showAdminMessage("사진 제목과 파일을 입력해 주세요.");
    return;
  }

  if (!file.type.startsWith("image/")) {
    showAdminMessage("이미지 파일만 업로드할 수 있습니다.");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    showAdminMessage("사진은 10MB 이하로 업로드해 주세요.");
    return;
  }

  photoUploadButton.disabled = true;
  showAdminMessage("사진 업로드 중...");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `photos/${crypto.randomUUID()}-${safeName}`;

  try {
    const { data: sessionData } =
      await adminSupabase.auth.getSession();

    if (!sessionData.session) {
      throw new Error("관리자 로그인이 필요합니다.");
    }

    const { error: uploadError } =
      await adminSupabase.storage
        .from("secret-photos")
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });

    if (uploadError) throw uploadError;

    const { error: insertError } =
      await adminSupabase
        .from("photos")
        .insert({
          title,
          caption,
          storage_path: storagePath,
          min_tier: minTier,
        });

    if (insertError) {
      await adminSupabase.storage
        .from("secret-photos")
        .remove([storagePath]);

      throw insertError;
    }

    showAdminMessage("사진 업로드 성공! 회원 갤러리에 등록됐습니다.");

    await loadAdminPhotos();
    await loadAdminMembers();

    document.querySelector("#photo-title").value = "";
    document.querySelector("#photo-caption").value = "";
    fileInput.value = "";

  } catch (error) {
    showAdminMessage(error.message || "사진 업로드에 실패했습니다.");
  } finally {
    photoUploadButton.disabled = false;
  }
});


// ===================================
// 민지 채팅 메시지 불러오기
// ===================================

async function loadChatMessages() {
  if (!memberToken) return;

  const chatMessages = document.querySelector("#chat-messages");
  if (!chatMessages) return;

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/chat-message`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          action: "list",
          token: memberToken,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "채팅 조회 실패");
    }

    chatMessages.replaceChildren();

    if (!result.messages || result.messages.length === 0) {
      const empty = document.createElement("div");
      empty.className = "chat-empty";
      empty.textContent = "민지의 첫 메시지를 기다려 주세요 💌";
      chatMessages.appendChild(empty);
      return;
    }

    result.messages.forEach((message) => {
      const item = document.createElement("div");
      item.className = "chat-message";

      const name = document.createElement("div");
      name.className = "chat-message-name";
      name.textContent = "민지";

      const bubble = document.createElement("div");
      bubble.className = "chat-message-bubble";
      bubble.textContent = message.content;

      const time = document.createElement("div");
      time.className = "chat-message-time";
      time.textContent = new Date(message.created_at)
        .toLocaleString("ko-KR");

      item.append(name, bubble, time);
      chatMessages.appendChild(item);
    });

    chatMessages.scrollTop = chatMessages.scrollHeight;

  } catch (error) {
    console.error("채팅 불러오기 오류:", error);
    chatMessages.textContent = "채팅을 불러오지 못했습니다.";
  }
}


// ===================================
// 관리자 전용 채팅 내역 불러오기
// ===================================

async function loadAdminChatMessages() {
  const history = document.querySelector("#admin-chat-history");

  if (!history) return;

  history.textContent = "채팅 내역을 불러오는 중...";

  try {
    const { data: sessionData } =
      await adminSupabase.auth.getSession();

    if (!sessionData.session) {
      throw new Error("관리자 로그인이 필요합니다.");
    }

    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/chat-message`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization":
            `Bearer ${sessionData.session.access_token}`,
        },
        body: JSON.stringify({
          action: "admin-list",
        }),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.error || "채팅 내역을 불러오지 못했습니다."
      );
    }

    history.replaceChildren();

    if (!result.messages || result.messages.length === 0) {
      history.textContent = "아직 채팅 메시지가 없습니다.";
      return;
    }

    result.messages.forEach((message) => {
      const wrapper = document.createElement("div");
      wrapper.style.display = "flex";
      wrapper.style.justifyContent = "flex-end";
      wrapper.style.marginBottom = "12px";

      const bubble = document.createElement("div");
      bubble.style.background = "#d7f7c5";
      bubble.style.color = "#222";
      bubble.style.padding = "12px 15px";
      bubble.style.borderRadius = "14px";
      bubble.style.maxWidth = "85%";
      bubble.style.whiteSpace = "pre-wrap";
      bubble.style.overflowWrap = "anywhere";

      const content = document.createElement("div");
      content.textContent = message.content;

      const time = document.createElement("div");
      time.textContent = new Date(
        message.created_at
      ).toLocaleString("ko-KR");

      time.style.fontSize = "11px";
      time.style.color = "#52734d";
      time.style.textAlign = "right";
      time.style.marginTop = "7px";

      bubble.appendChild(content);
      bubble.appendChild(time);
      wrapper.appendChild(bubble);
      history.appendChild(wrapper);
    });

    history.scrollTop = history.scrollHeight;

  } catch (error) {
    history.textContent =
      error.message || "채팅 내역을 불러오지 못했습니다.";

    console.error("관리자 채팅 조회 오류:", error);
  }
}

// ===================================
// 관리자 민지 채팅 메시지 전송
// ===================================

const adminChatSendButton =
  document.querySelector("#admin-chat-send");

const adminChatContent =
  document.querySelector("#admin-chat-content");

const adminChatStatus =
  document.querySelector("#admin-chat-status");

if (adminChatSendButton && adminChatContent) {
  adminChatSendButton.addEventListener("click", async () => {
    const content = adminChatContent.value.trim();

    if (!content) {
      adminChatStatus.textContent = "메시지를 입력해 주세요.";
      return;
    }

    adminChatSendButton.disabled = true;
    adminChatStatus.textContent = "메시지 전송 중...";

    try {
      const { data: sessionData } =
        await adminSupabase.auth.getSession();

      if (!sessionData.session) {
        throw new Error("관리자 로그인이 필요합니다.");
      }

      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/chat-message`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_ANON_KEY,
            "Authorization":
              `Bearer ${sessionData.session.access_token}`,
          },
          body: JSON.stringify({
            action: "send",
            content,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.error || "메시지 전송에 실패했습니다."
        );
      }

      adminChatContent.value = "";
      adminChatStatus.textContent = "메시지를 전송했습니다! 💌";

    await loadAdminChatMessages();

    } catch (error) {
      adminChatStatus.textContent =
        error.message || "메시지 전송에 실패했습니다.";

      console.error("채팅 전송 오류:", error);

    } finally {
      adminChatSendButton.disabled = false;
    }
  });
}
