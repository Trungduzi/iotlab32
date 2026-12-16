import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type User = { ID: number; USERNAME: string; ROLE: string };
type Telemetry = {
  lightPercent: number;
  brightness: number;
  displayOn: boolean;
  switchOn?: boolean | null;
  scheduleAllows?: boolean | null;
  receivedAt: string;
};
type Schedule = { enabled: boolean; onTime: string; offTime: string };
type Display = {
  ID: number;
  NAME: string;
  CONTENT: string;
  UPDATED_AT: string;
  OWNER: string | null;
  OWNER_ID: number | null;
  TELEMETRY: Telemetry | null;
  DEVICE_STATUS?: string;
  MANUAL_ON: boolean;
  EFFECT: string;
  SCHEDULE_ENABLED: boolean;
  SCHEDULE_ON: string;
  SCHEDULE_OFF: string;
  SCHEDULE_EXPECTED_ON: boolean;
};
type Me = { id: number; username: string; role: string };

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch("/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    let payload;
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }
    throw new ApiError(
      payload.message || "Yêu cầu thất bại (" + response.status + ")",
      response.status,
    );
  }
  return response.status === 200 &&
    response.headers.get("content-type")?.includes("json")
    ? response.json()
    : null;
}

function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState("");
  const [users, setUsers] = useState<User[]>([]),
    [displays, setDisplays] = useState<Display[]>([]);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [newUser, setNewUser] = useState(""),
    [newPass, setNewPass] = useState("");
  const [name, setName] = useState(""),
    [owner, setOwner] = useState("");
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [scheduleDrafts, setScheduleDrafts] = useState<
    Record<number, Schedule>
  >({});
  const [displayDrafts, setDisplayDrafts] = useState<
    Record<number, { name: string; ownerId: string }>
  >({});
  const [effects, setEffects] = useState<Record<number, string>>({});
  const [tab, setTab] = useState<"displays" | "users">("displays");
  const [creating, setCreating] = useState(false);
  const [serverReachable, setServerReachable] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [powerPending, setPowerPending] = useState(false);
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [userPending, setUserPending] = useState(false);

  function expireSession() {
    setMe(null);
    setDisplays([]);
    setUsers([]);
    setResetUserId(null);
    setResetPassword("");
    setError("Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.");
  }

  async function load(user: Me) {
    const nextDisplays = await api("/displays");
    const nextUsers = user.role === "ADMIN" ? await api("/users") : [];
    setDisplays(nextDisplays);
    setUsers(nextUsers);
  }

  useEffect(() => {
    api("/session")
      .then((user) => {
        setMe(user);
        return load(user);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!me) return;
    let active = true;
    const timer = setInterval(() => {
      api("/displays")
        .then((next) => {
          if (active) {
            setDisplays(next);
            setServerReachable(true);
          }
        })
        .catch((e) => {
          if (active && e instanceof ApiError && e.status === 401) expireSession();
          else if (active) setServerReachable(false);
        });
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [me]);

  async function run(fn: () => Promise<void>, success?: string) {
    try {
      setError("");
      setNotice("");
      await fn();
      if (success) setNotice(success);
    } catch (e) {
      if (me && e instanceof ApiError && e.status === 401) expireSession();
      else setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!me)
    return (
      <main className="login-page">
        <section className="login-shell">
          <div className="login-form-side">
            <div className="login-brand">
              <span className="brand-mark" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <rect x="3" y="5" width="18" height="14" rx="3" />
                  <path
                    d="M7 9h.01M12 9h.01M17 9h.01M7 15h.01M12 15h.01M17 15h.01"
                    strokeLinecap="round"
                    strokeWidth="3"
                  />
                </svg>
              </span>
              <span>
                <strong>Lumen</strong>
                <small>LED DISPLAY STUDIO</small>
              </span>
            </div>
            <div className="login-content">
              <div className="login-eyebrow">
                <span /> KHÔNG GIAN QUẢN LÝ
              </div>
              <h1>
                Chào mừng
                <br />
                trở lại<span className="login-period">.</span>
              </h1>
              <p>
                Đăng nhập để quản lý nội dung và theo dõi bảng quảng cáo của
                bạn.
              </p>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              <form
                className="login-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const user = await api("/session", "POST", {
                      username,
                      password,
                    });
                    setMe(user);
                    setPassword("");
                    await load(user);
                  });
                }}
              >
                <label>
                  Tên đăng nhập
                  <input
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập tên đăng nhập"
                    required
                  />
                </label>
                <label>
                  Mật khẩu
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    required
                  />
                </label>
                <button>
                  Đăng nhập <span aria-hidden="true">↗</span>
                </button>
              </form>
            </div>
            <div className="login-foot">
              <span>LUMEN STUDIO</span>
              <span>LAB 3.2 / IOT</span>
            </div>
          </div>
          <div className="login-art" aria-hidden="true">
            <div className="art-top">
              <span>DISPLAY STUDIO</span>
              <span>01 / 02</span>
            </div>
            <div className="art-copy">
              <div className="art-eyebrow">
                <span /> MỌI THỨ TRONG TẦM TAY
              </div>
              <h2>
                Cho thông điệp
                <br />
                <em>luôn nổi bật.</em>
              </h2>
              <p>
                Một không gian để điều khiển và chăm chút cho từng bảng LED.
              </p>
            </div>
            <div className="art-display">
              <div className="art-display-top">
                <span>LED DISPLAY</span>
                <span>● MÔ PHỎNG</span>
              </div>
              <div className="art-matrix">
                <span>HELLO</span>
              </div>
              <div className="art-display-bottom">
                <span>YOUR MESSAGE, YOUR WAY</span>
                <span>↗</span>
              </div>
            </div>
            <div className="art-bottom">
              <span>THIẾT KẾ ĐỂ KẾT NỐI</span>
              <span>● &nbsp; LUMEN STUDIO</span>
            </div>
          </div>
        </section>
      </main>
    );

  const admin = me.role === "ADMIN";
  const currentId = displays.some((d) => d.ID === selectedId)
    ? selectedId
    : displays[0]?.ID;
  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-symbol">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path
                d="M7 9h.01M12 9h.01M17 9h.01M7 15h.01M12 15h.01M17 15h.01"
                strokeLinecap="round"
                strokeWidth="3"
              />
            </svg>
          </div>
          <div>
            <strong>Lumen</strong>
            <span>DISPLAY STUDIO</span>
          </div>
        </div>
        <div className="sidebar-label">KHÔNG GIAN LÀM VIỆC</div>
        <nav className="sidebar-nav" aria-label="Điều hướng">
          <button
            className={tab === "displays" ? "selected" : ""}
            onClick={() => {
              setTab("displays");
              setError("");
              setNotice("");
            }}
          >
            <span className="nav-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="3" y="4" width="18" height="14" rx="2" />
                <path d="M8 21h8M12 18v3" />
              </svg>
            </span>{" "}
            Bảng LED <span className="nav-count">{displays.length}</span>
          </button>
          {admin && (
            <button
              className={tab === "users" ? "selected" : ""}
              onClick={() => {
                setTab("users");
                setError("");
                setNotice("");
              }}
            >
              <span className="nav-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <circle cx="9" cy="8" r="3" />
                  <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 13a5 5 0 0 1 4 5v2" />
                </svg>
              </span>{" "}
              Người dùng <span className="nav-count">{users.length}</span>
            </button>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="profile">
            <span className="profile-avatar">
              {me.username.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{me.username}</strong>
              <small>{admin ? "Quản trị viên" : "Người dùng"}</small>
            </div>
          </div>
          <button
            className="logout"
            onClick={() =>
              run(async () => {
                await api("/session", "DELETE");
                setMe(null);
                setDisplays([]);
                setUsers([]);
                setSelectedId(null);
                setTab("displays");
              })
            }
          >
            Đăng xuất ↗
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <div className="dashboard-top">
          <span>
            LAB 3.2 <span className="top-separator">/</span>{" "}
            {tab === "displays" ? "BẢNG LED" : "NGƯỜI DÙNG"}
          </span>
          <span className="top-badge">
            <span className="status-dot" /> Không gian quản lý
          </span>
        </div>
        <div className="heading">
          <div>
            <div className="eyebrow">
              {admin ? "TRUNG TÂM ĐIỀU KHIỂN" : "KHÔNG GIAN CỦA BẠN"}
            </div>
            <h1>{tab === "displays" ? "Bảng quảng cáo" : "Người dùng"}</h1>
            <p>
              {tab === "displays"
                ? "Theo dõi thiết bị, điều khiển và cập nhật nội dung tại một nơi."
                : "Quản lý tài khoản và quyền sử dụng bảng LED."}
            </p>
          </div>
          <div className="heading-counter">
            <strong>{String(displays.length).padStart(2, "0")}</strong>
            <span>
              BẢNG ĐÃ TẠO
              <br />
              <small>Tối đa 02 bảng</small>
            </span>
          </div>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}
        {(!admin || tab === "displays") && (
          <>
            <div className="sectionhead section-intro">
              <div>
                <h2>{admin ? "Tất cả bảng LED" : "Bảng LED của bạn"}</h2>
                <p>
                  {admin
                    ? "Tối đa 2 bảng, tương ứng hai bảng LED trong Wokwi."
                    : "Chỉnh nội dung và theo dõi số liệu từ bảng."}
                </p>
              </div>
              {admin && (
                <button
                  className="secondary"
                  disabled={!creating && displays.length >= 2}
                  onClick={() => setCreating(!creating)}
                >
                  {creating
                    ? "Đóng"
                    : displays.length >= 2
                      ? "Đã đủ 2 bảng"
                      : "+ Thêm bảng"}
                </button>
              )}
            </div>
            {admin && creating && (
              <form
                className="card create-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const next: Display[] = await api("/displays", "POST", {
                      name,
                      ownerId: owner ? Number(owner) : null,
                    });
                    const created = next.find(
                      (item) =>
                        !displays.some((previous) => previous.ID === item.ID),
                    );
                    if (created) setSelectedId(created.ID);
                    setName("");
                    setOwner("");
                    setCreating(false);
                    await load(me);
                  }, "Đã thêm bảng LED.");
                }}
              >
                <div>
                  <h2>Thêm bảng LED</h2>
                  <p>Đặt tên và chọn người quản lý nếu cần.</p>
                </div>
                <div className="formrow">
                  <label>
                    Tên bảng
                    <input
                      required
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ví dụ: Bảng cửa hàng"
                    />
                  </label>
                  <label>
                    Người quản lý
                    <select
                      value={owner}
                      onChange={(e) => setOwner(e.target.value)}
                    >
                      <option value="">Chưa gán</option>
                      {users.map((u) => (
                        <option key={u.ID} value={u.ID}>
                          {u.USERNAME}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button>Thêm bảng</button>
                </div>
              </form>
            )}
            {displays.length > 0 && (
              <div
                className="board-picker"
                role="group"
                aria-label="Chọn bảng LED"
              >
                {displays.map((d) => (
                  <button
                    key={d.ID}
                    type="button"
                    aria-pressed={currentId === d.ID}
                    className={
                      "board-choice" +
                      (currentId === d.ID ? " is-selected" : "")
                    }
                    onClick={() => setSelectedId(d.ID)}
                  >
                    <span className="board-choice-icon">▦</span>
                    <span className="board-choice-text">
                      <strong>{d.NAME}</strong>
                      <small>
                        Bảng #{d.ID} · {d.OWNER || "Chưa gán"}
                      </small>
                    </span>
                    <span className="board-choice-check" aria-hidden="true">
                      {currentId === d.ID ? "✓" : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div className="display-list">
              {displays
                .filter((d) => d.ID === currentId)
                .map((d) => {
                  const schedule = scheduleDrafts[d.ID] ?? {
                    enabled: !!d.SCHEDULE_ENABLED,
                    onTime: d.SCHEDULE_ON || "08:00",
                    offTime: d.SCHEDULE_OFF || "22:00",
                  };
                  const status = serverReachable
                    ? d.DEVICE_STATUS || "unknown"
                    : "unknown";
                  const statusText: Record<string, string> = {
                    recent: "Có tín hiệu gần đây",
                    offline: "Mất tín hiệu",
                    waiting: "Chưa có tín hiệu",
                    unknown: "Không xác định",
                  };
                  const recent = status === "recent";
                  const telemetry = d.TELEMETRY;
                  const previewText = drafts[d.ID] ?? d.CONTENT;
                  const selectedEffect = effects[d.ID] ?? d.EFFECT ?? "LEFT";
                  const displayDraft = displayDrafts[d.ID] ?? {
                    name: d.NAME,
                    ownerId: d.OWNER_ID == null ? "" : String(d.OWNER_ID),
                  };
                  return (
                    <article className="card display-workspace" key={d.ID}>
                      <div className="display-editor stack">
                        <div className="row">
                          <h2>{d.NAME}</h2>
                          <span className="tag">Bảng #{d.ID}</span>
                        </div>
                        <span className="sub">
                          Người quản lý: {d.OWNER || "Chưa gán"}
                        </span>
                        <div className="power-panel">
                          <div>
                            <span className="power-kicker">
                              ĐIỀU KHIỂN THIẾT BỊ
                            </span>
                            <strong>Trạng thái bảng</strong>
                            <div className="sub">
                              {powerPending
                                ? "Đang gửi lệnh…"
                                : d.MANUAL_ON !== false
                                  ? "Đã chọn bật"
                                  : "Đã chọn tắt"}
                            </div>
                          </div>
                          <label className="power-switch">
                            <input
                              type="checkbox"
                              role="switch"
                              aria-label={"Bật bảng " + d.NAME}
                              checked={d.MANUAL_ON !== false}
                              disabled={powerPending}
                              onChange={(e) => {
                                const enabled = e.target.checked;
                                setPowerPending(true);
                                void run(async () => {
                                  await api(
                                    "/displays/" + d.ID + "/power",
                                    "PUT",
                                    { enabled },
                                  );
                                  await load(me);
                                }, "Đã gửi lệnh. Trạng thái thực tế sẽ cập nhật khi ESP32 phản hồi.").finally(
                                  () => setPowerPending(false),
                                );
                              }}
                            />
                            <span aria-hidden="true" />
                          </label>
                        </div>
                        <span className="sub">
                          Bật hoặc tắt bằng web hay công tắc đều điều khiển
                          bảng. Nếu có lịch, bảng chỉ sáng trong giờ cho phép.
                        </span>
                        <div className={"connection-status " + status}>
                          <span className="status-dot" />
                          <div>
                            <strong>
                              ESP32 · {statusText[status] || statusText.unknown}
                            </strong>
                            <div className="sub">
                              {status === "recent"
                                ? "Đã nhận dữ liệu trong 90 giây qua."
                                : status === "offline"
                                  ? "Không nhận dữ liệu trong 90 giây qua."
                                  : status === "waiting"
                                    ? "Backend đang chờ dữ liệu từ ESP32."
                                    : !serverReachable
                                      ? "Không kết nối được backend."
                                      : "Backend chưa kết nối broker hoặc chưa xác định được trạng thái."}
                            </div>
                          </div>
                        </div>
                        <div className="telemetry-panel">
                          <div className="telemetry-title">
                            THIẾT BỊ & CẢM BIẾN
                          </div>
                          {telemetry ? (
                            <>
                              <div className="telemetry-row">
                                <span>
                                  Màn hình {recent ? "" : "(lần cuối)"}
                                </span>
                                <strong>
                                  {telemetry.displayOn ? "Bật" : "Tắt"}
                                </strong>
                              </div>
                              <div className="telemetry-row">
                                <span>Ánh sáng tương đối</span>
                                <strong>{telemetry.lightPercent}%</strong>
                              </div>
                              <div className="telemetry-row">
                                <span>Độ sáng tự động</span>
                                <strong>{telemetry.brightness}/15</strong>
                              </div>
                              <div className="telemetry-time">
                                Nhận lúc{" "}
                                {new Date(telemetry.receivedAt).toLocaleString(
                                  "vi-VN",
                                )}
                              </div>
                            </>
                          ) : (
                            <div className="sub">
                              Chưa nhận dữ liệu từ ESP32.
                            </div>
                          )}
                        </div>
                        <label>
                          Nội dung quảng cáo
                          <input
                            maxLength={200}
                            value={previewText}
                            onChange={(e) =>
                              setDrafts({ ...drafts, [d.ID]: e.target.value })
                            }
                          />
                        </label>
                        <span className="sub">
                          Nhập chữ không dấu, tối đa 200 ký tự.
                        </span>
                        <label>
                          Hiệu ứng quảng cáo
                          <select
                            value={selectedEffect}
                            onChange={(e) =>
                              setEffects({ ...effects, [d.ID]: e.target.value })
                            }
                          >
                            <option value="LEFT">Chạy sang trái</option>
                            <option value="RIGHT">Chạy sang phải</option>
                            <option value="BLINK">Nhấp nháy</option>
                            <option value="STATIC">Đứng yên</option>
                          </select>
                        </label>
                        <button
                          onClick={() =>
                            run(async () => {
                              await api(
                                "/displays/" + d.ID + "/content",
                                "PUT",
                                { content: previewText },
                              );
                              await api(
                                "/displays/" + d.ID + "/effect",
                                "PUT",
                                { effect: selectedEffect },
                              );
                              await load(me);
                            }, "Đã lưu nội dung và hiệu ứng. ESP32 cần kết nối để nhận thay đổi.")
                          }
                        >
                          Lưu quảng cáo
                        </button>
                        <details className="schedule-details">
                          <summary>
                            Lịch bật tắt{" "}
                            {d.SCHEDULE_ENABLED ? "· Đang dùng" : "· Chưa dùng"}
                          </summary>
                          <form
                            className="schedule-form stack"
                            onSubmit={(e) => {
                              e.preventDefault();
                              run(async () => {
                                await api(
                                  "/displays/" + d.ID + "/schedule",
                                  "PUT",
                                  schedule,
                                );
                                setScheduleDrafts((previous) => {
                                  const next = { ...previous };
                                  delete next[d.ID];
                                  return next;
                                });
                                await load(me);
                              }, "Đã lưu lịch. ESP32 cần kết nối để nhận lệnh.");
                            }}
                          >
                            <div>
                              <h2>Lịch bật tắt</h2>
                              <div className="sub">
                                Lặp mỗi ngày theo giờ Việt Nam.
                              </div>
                            </div>
                            <label className="schedule-toggle">
                              <input
                                type="checkbox"
                                checked={schedule.enabled}
                                onChange={(e) =>
                                  setScheduleDrafts({
                                    ...scheduleDrafts,
                                    [d.ID]: {
                                      ...schedule,
                                      enabled: e.target.checked,
                                    },
                                  })
                                }
                              />{" "}
                              Bật lịch tự động
                            </label>
                            <div className="schedule-times">
                              <label>
                                Giờ bật
                                <input
                                  type="time"
                                  required
                                  value={schedule.onTime}
                                  onChange={(e) =>
                                    setScheduleDrafts({
                                      ...scheduleDrafts,
                                      [d.ID]: {
                                        ...schedule,
                                        onTime: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </label>
                              <label>
                                Giờ tắt
                                <input
                                  type="time"
                                  required
                                  value={schedule.offTime}
                                  onChange={(e) =>
                                    setScheduleDrafts({
                                      ...scheduleDrafts,
                                      [d.ID]: {
                                        ...schedule,
                                        offTime: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <span className="sub">
                              Ngoài giờ bật, lịch sẽ giữ bảng tắt. Web và công
                              tắc vẫn thay đổi trạng thái đã chọn.
                            </span>
                            <button className="secondary">Lưu lịch</button>
                          </form>
                        </details>
                      </div>
                      <aside className="display-preview">
                        <div className="preview-heading">
                          <div>
                            <div className="telemetry-title">
                              XEM TRƯỚC BẢNG LED
                            </div>
                            <h2>Nội dung đang soạn</h2>
                          </div>
                          <span className="preview-live">MÔ PHỎNG</span>
                        </div>
                        <div
                          className={
                            "matrix-frame" +
                            (recent && telemetry && !telemetry.displayOn
                              ? " matrix-off"
                              : "")
                          }
                        >
                          <div className="matrix-screen">
                            <div
                              className={
                                "matrix-scroll effect-" +
                                selectedEffect.toLowerCase()
                              }
                              key={previewText + selectedEffect}
                            >
                              {previewText || "NOI DUNG LED"}
                            </div>
                          </div>
                        </div>
                        <div className="preview-caption">
                          Chữ chạy minh họa, có thể khác bảng thật.
                          {recent && telemetry && !telemetry.displayOn
                            ? " ESP32 báo màn hình đang tắt."
                            : ""}
                        </div>
                        <div className="preview-info">
                          <span>Lịch hiện tại</span>
                          <strong>
                            {d.SCHEDULE_ENABLED
                              ? d.SCHEDULE_EXPECTED_ON
                                ? "Trong giờ bật"
                                : "Trong giờ tắt"
                              : "Chưa bật lịch"}
                          </strong>
                        </div>
                        <div className="preview-info">
                          <span>Màn hình thực tế</span>
                          <strong>
                            {recent && telemetry
                              ? telemetry.displayOn
                                ? "Đang bật"
                                : "Đang tắt"
                              : "Chưa xác định"}
                          </strong>
                        </div>
                        {admin && (
                          <details className="display-management">
                            <summary>Quản lý bảng và phân quyền</summary>
                            <form
                              className="stack"
                              onSubmit={(e) => {
                                e.preventDefault();
                                run(async () => {
                                  await api("/displays/" + d.ID, "PUT", {
                                    name: displayDraft.name,
                                    ownerId: displayDraft.ownerId
                                      ? Number(displayDraft.ownerId)
                                      : null,
                                  });
                                  setDisplayDrafts((previous) => {
                                    const next = { ...previous };
                                    delete next[d.ID];
                                    return next;
                                  });
                                  await load(me);
                                }, "Đã lưu thông tin và quyền quản lý bảng.");
                              }}
                            >
                              <label>
                                Tên bảng
                                <input
                                  required
                                  maxLength={100}
                                  value={displayDraft.name}
                                  onChange={(e) =>
                                    setDisplayDrafts({
                                      ...displayDrafts,
                                      [d.ID]: {
                                        ...displayDraft,
                                        name: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </label>
                              <label>
                                Người quản lý
                                <select
                                  value={displayDraft.ownerId}
                                  onChange={(e) =>
                                    setDisplayDrafts({
                                      ...displayDrafts,
                                      [d.ID]: {
                                        ...displayDraft,
                                        ownerId: e.target.value,
                                      },
                                    })
                                  }
                                >
                                  <option value="">
                                    Chưa gán — gỡ quyền quản lý
                                  </option>
                                  {users.map((u) => (
                                    <option key={u.ID} value={u.ID}>
                                      {u.USERNAME}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <span className="sub">
                                Chọn người khác để chuyển quyền, hoặc chọn “Chưa
                                gán” để gỡ quyền.
                              </span>
                              <div className="management-actions">
                                <button>Lưu thay đổi</button>
                                <button
                                  type="button"
                                  className="danger"
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        "Xóa bảng #" +
                                          d.ID +
                                          " “" +
                                          d.NAME +
                                          "”? Nội dung và lịch sẽ bị xóa.",
                                      )
                                    )
                                      run(async () => {
                                        await api(
                                          "/displays/" + d.ID,
                                          "DELETE",
                                        );
                                        await load(me);
                                      }, "Đã xóa bảng LED.");
                                  }}
                                >
                                  Xóa bảng
                                </button>
                              </div>
                            </form>
                          </details>
                        )}
                      </aside>
                    </article>
                  );
                })}
            </div>
            {!displays.length && (
              <div className="card empty-list">
                <strong>Chưa có bảng LED</strong>
                <p>
                  {admin
                    ? "Nhấn “Thêm bảng” để bắt đầu và gán cho người dùng."
                    : "Chưa có bảng LED nào được gán cho tài khoản này."}
                </p>
              </div>
            )}
          </>
        )}
        {admin && tab === "users" && (
          <section>
            <div className="sectionhead section-intro">
              <div>
                <h2>Người dùng</h2>
                <p>Tạo tài khoản và xem ai đang sở hữu từng bảng LED.</p>
              </div>
              <span className="muted">{users.length} tài khoản</span>
            </div>
            <div className="management-grid">
              <div className="card user-list">
                <h2>Danh sách tài khoản</h2>
                <div className="user-rows">
                  {users.map((user) => (
                    <div className="user-entry" key={user.ID}>
                    <div className="user-row">
                      <div className="user-avatar">
                        {user.USERNAME.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="user-info">
                        <strong>{user.USERNAME}</strong>
                        <span>
                          {user.ROLE === "ADMIN"
                            ? "Quản trị viên"
                            : "Người dùng"}
                        </span>
                      </div>
                      <span className="user-count">
                        {
                          displays.filter((d) => d.OWNER === user.USERNAME)
                            .length
                        }{" "}
                        bảng
                      </span>
                      {user.ROLE === "USER" && <div className="user-actions">
                        <button type="button" className="secondary" disabled={userPending} onClick={() => {
                          setResetUserId(resetUserId === user.ID ? null : user.ID);
                          setResetPassword("");
                        }}>{resetUserId === user.ID ? "Đóng" : "Đặt lại mật khẩu"}</button>
                        <button type="button" className="user-delete" disabled={userPending} onClick={() => {
                          if (!window.confirm('Xóa tài khoản "' + user.USERNAME + '"? Các bảng được giao sẽ chuyển về chưa gán.')) return;
                          setUserPending(true);
                          void run(async () => {
                            await api("/users/" + user.ID, "DELETE");
                            setResetUserId(null);
                            setResetPassword("");
                            await load(me);
                          }, "Đã xóa tài khoản và gỡ quyền quản lý bảng.").finally(() => setUserPending(false));
                        }}>Xóa</button>
                      </div>}
                    </div>
                    {user.ROLE === "USER" && resetUserId === user.ID && <form className="reset-password-form" onSubmit={(e) => {
                      e.preventDefault();
                      setUserPending(true);
                      void run(async () => {
                        await api("/users/" + user.ID + "/password", "PUT", { password: resetPassword });
                        setResetPassword("");
                        setResetUserId(null);
                      }, "Đã đặt lại mật khẩu. Người dùng cần đăng nhập lại.").finally(() => setUserPending(false));
                    }}>
                      <label>Mật khẩu mới cho {user.USERNAME}<input type="password" autoComplete="new-password" required minLength={6} value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} placeholder="Tối thiểu 6 ký tự" /></label>
                      <span className="sub">Các phiên đăng nhập hiện tại của tài khoản sẽ hết hiệu lực.</span>
                      <button disabled={userPending}>{userPending ? "Đang lưu…" : "Lưu mật khẩu mới"}</button>
                    </form>}
                    </div>
                  ))}
                </div>
              </div>
              <form
                className="card stack create-user"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await api("/users", "POST", {
                      username: newUser,
                      password: newPass,
                    });
                    setNewUser("");
                    setNewPass("");
                    await load(me);
                  }, "Đã tạo tài khoản người dùng.");
                }}
              >
                <div>
                  <h2>Thêm người dùng</h2>
                  <p>Tài khoản mới có thể quản lý bảng được gán.</p>
                </div>
                <label>
                  Tên đăng nhập
                  <input
                    required
                    value={newUser}
                    onChange={(e) => setNewUser(e.target.value)}
                    placeholder="Ví dụ: cuahang02"
                  />
                </label>
                <label>
                  Mật khẩu
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                  />
                </label>
                <button>Tạo tài khoản</button>
              </form>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
