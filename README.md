# BuildManager — Hệ Thống Quản Lý Công Trình

Ứng dụng quản lý toàn diện cho công ty xây dựng: giao việc nhân công, quản lý vật tư kho, theo dõi chi phí công trình, bán lẻ và xuất hóa đơn.

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Kiến trúc hệ thống](#2-kiến-trúc-hệ-thống)
3. [Database Schema](#3-database-schema)
4. [API Endpoints](#4-api-endpoints)
5. [Cài đặt & Chạy](#5-cài-đặt--chạy)
6. [Phân quyền](#6-phân-quyền)
7. [Roadmap](#7-roadmap)
8. [Cấu trúc thư mục](#8-cấu-trúc-thư-mục)

---

## 1. Tổng quan

| Thông tin | Chi tiết |
|---|---|
| Tên dự án | BuildManager |
| Phiên bản | v1.0.0 — MVP |
| Backend | FastAPI + PostgreSQL + SQLAlchemy (async) |
| Frontend Web | Next.js 14 (admin dashboard) |
| Frontend Mobile | React Native / Expo (công nhân) |
| Deploy | Docker Compose + Nginx |
| Mục tiêu | 5–20 người dùng nội bộ |

### Người dùng

| Role | Thiết bị | Mô tả |
|---|---|---|
| `admin` | Web + Mobile | Toàn quyền hệ thống |
| `manager` | Web + Mobile | Quản lý công trình, duyệt phiếu |
| `staff` | Web | Thủ kho, kế toán |
| Công nhân | Mobile | Chấm công, xem việc, xem lương |

---

## 2. Kiến trúc hệ thống

```
┌─────────────────────────────────────────────────────┐
│  CLIENT LAYER                                        │
│  ┌──────────────────┐   ┌──────────────────────┐   │
│  │  Web Admin        │   │  Mobile (Expo)        │   │
│  │  Next.js 14       │   │  React Native         │   │
│  │  Quản lý / GĐ    │   │  Công nhân / Tổ trưởng│   │
│  └──────────────────┘   └──────────────────────┘   │
└──────────────────────────┬──────────────────────────┘
                           │ HTTPS / REST API
┌──────────────────────────▼──────────────────────────┐
│  GATEWAY                                             │
│  Nginx (Reverse Proxy + SSL)                        │
└──────────────────────────┬──────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────┐
│  APPLICATION LAYER — FastAPI                         │
│  ┌──────────┐ ┌─────────┐ ┌──────────┐ ┌────────┐ │
│  │ Auth/JWT │ │Projects │ │ Workers  │ │ Tasks  │ │
│  ├──────────┤ ├─────────┤ ├──────────┤ ├────────┤ │
│  │Materials │ │ Costs   │ │ Invoices │ │Reports │ │
│  └──────────┘ └─────────┘ └──────────┘ └────────┘ │
└──────────────────────────┬──────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────┐
│  DATA LAYER                                          │
│  PostgreSQL (main DB)    Redis (cache/session)       │
│  /uploads (media files)                             │
└─────────────────────────────────────────────────────┘
```

---

## 3. Database Schema

### 11 bảng chính

#### Nhóm lõi

| Bảng | Mô tả | Quan hệ chính |
|---|---|---|
| `users` | Tài khoản hệ thống (admin/manager/staff) | 1:1 → workers |
| `workers` | Hồ sơ công nhân (có thể không có user) | N:M → projects qua attendance |
| `projects` | Công trình — trung tâm của mọi dữ liệu | 1:N → tasks, attendance, costs |
| `tasks` | Công việc giao cho nhân công | N:1 → project, N:1 → worker |
| `attendance` | Bảng chấm công hàng ngày | N:1 → worker, project, task |

#### Nhóm chi phí & tài chính

| Bảng | Mô tả | Quan hệ chính |
|---|---|---|
| `materials` | Danh mục vật tư, tồn kho | 1:N → stock_movements |
| `stock_movements` | Sổ kho — mọi nhập/xuất/điều chỉnh | N:1 → material, project |
| `payroll` | Bảng lương tháng theo công trình | N:1 → worker, project |
| `extra_costs` | Chi phí phát sinh (máy, thầu phụ...) | N:1 → project |
| `invoices` | Hóa đơn xuất cho chủ đầu tư | N:1 → project, 1:N → payments |
| `payments` | Từng đợt thanh toán của hóa đơn | N:1 → invoice |

### Trường quan trọng nhất

```sql
-- Mọi bảng chi phí đều có project_id — đây là trường gắn kết tất cả
stock_movements.project_id  → biết vật tư xuất cho công trình nào
payroll.project_id          → tổng lương thuộc công trình nào
extra_costs.project_id      → chi phí phát sinh của công trình nào

-- Pattern "sổ kho" — không sửa số cũ, chỉ thêm dòng mới
stock_movements.move_type: "in" | "out" | "adjust"
-- Tồn kho thực = SUM(qty WHERE type='in') - SUM(qty WHERE type='out')

-- Pattern "phê duyệt 2 bước"
stock_movements.status: "pending" → "approved" | "rejected"
extra_costs.status:     "pending" → "approved" | "rejected"
-- Tổ trưởng tạo → Quản lý duyệt → mới tính vào chi phí
```

---

## 4. API Endpoints

Base URL: `http://localhost:8000/api/v1`

Swagger UI: `http://localhost:8000/docs`

### Authentication

| Method | Endpoint | Mô tả | Auth |
|---|---|---|---|
| POST | `/auth/login` | Đăng nhập → JWT | — |
| POST | `/auth/refresh` | Refresh access token | Refresh token |
| GET | `/auth/me` | Thông tin user hiện tại | Bearer |

**Login request:**
```json
POST /api/v1/auth/login
{
  "phone": "0909123456",
  "password": "matkhau123"
}
```

**Response:**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "token_type": "bearer"
}
```

### Projects

| Method | Endpoint | Mô tả | Role |
|---|---|---|---|
| GET | `/projects` | Danh sách công trình | All |
| POST | `/projects` | Tạo công trình mới | Manager+ |
| GET | `/projects/{id}` | Chi tiết công trình | All |
| PATCH | `/projects/{id}/status` | Cập nhật trạng thái | Manager+ |
| GET | `/projects/{id}/cost-summary` | **Tổng hợp chi phí** | All |

**Cost summary response:**
```json
{
  "project_id": "uuid",
  "project_name": "Nhà Phố Q7",
  "contract_value": 2500000000,
  "budget_total": 1350000000,
  "actual_labor": 380000000,
  "actual_material": 860000000,
  "actual_extra": 62000000,
  "actual_total": 1302000000,
  "total_invoiced": 2000000000,
  "total_paid": 1750000000,
  "remaining_unpaid": 250000000,
  "profit_estimate": 1198000000,
  "profit_rate": 47.92
}
```

### Workers & Attendance

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/workers` | Danh sách công nhân |
| POST | `/workers` | Thêm công nhân |
| GET | `/attendance` | Bảng chấm công (filter by date/project) |
| POST | `/attendance` | Chấm công (kèm GPS + ảnh) |

### Materials & Costs

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/materials` | Danh sách vật tư + tồn kho |
| POST | `/costs/stock-movements` | Tạo phiếu xuất/nhập kho |
| POST | `/costs/extra` | Nhập chi phí phát sinh |
| PATCH | `/costs/stock-movements/{id}/approve` | Duyệt phiếu xuất kho |

### Invoices & Reports

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/invoices` | Tạo hóa đơn |
| POST | `/invoices/{id}/payments` | Ghi nhận thanh toán |
| GET | `/reports/dashboard` | Dashboard tổng hợp |
| GET | `/reports/project/{id}/cost` | Báo cáo chi phí công trình |

---

## 5. Cài đặt & Chạy

### Yêu cầu

- Docker Desktop (Windows/Mac) hoặc Docker + Docker Compose (Linux)
- Git

### Bước 1 — Clone và cấu hình

```bash
git clone <repo-url> build-manager
cd build-manager

# Tạo file .env từ template
cp .env.example .env

# Sửa các giá trị trong .env (bắt buộc đổi SECRET_KEY và DB_PASSWORD)
nano .env
```

### Bước 2 — Khởi động

```bash
# Build và chạy tất cả services
docker compose up -d --build

# Xem logs
docker compose logs -f backend

# Kiểm tra health
curl http://localhost:8000/health
```

### Bước 3 — Tạo tài khoản admin đầu tiên

```bash
docker compose exec backend python -c "
import asyncio
from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.core.security import hash_password
import uuid

async def create_admin():
    async with AsyncSessionLocal() as db:
        user = User(
            id=uuid.uuid4(),
            full_name='Admin',
            phone='0909000000',
            password_hash=hash_password('admin123'),
            role='admin',
        )
        db.add(user)
        await db.commit()
        print('Admin tạo thành công!')

asyncio.run(create_admin())
"
```

### Bước 4 — Test API

```bash
# Login
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"0909000000","password":"admin123"}'

# Truy cập Swagger UI
open http://localhost:8000/docs
```

### Chạy môi trường dev (hot-reload)

```bash
# Backend tự động reload khi sửa code (volume mount đã cấu hình)
docker compose up backend postgres redis

# Chạy migration thủ công
docker compose exec backend alembic upgrade head

# Tạo migration mới sau khi thêm model
docker compose exec backend alembic revision --autogenerate -m "add_new_table"
```

### Dừng hệ thống

```bash
docker compose down           # Dừng, giữ data
docker compose down -v        # Dừng, XÓA data (cẩn thận!)
```

---

## 6. Phân quyền

```
admin
  └── Toàn quyền: CRUD mọi thứ, quản lý users, xem tất cả báo cáo

manager
  └── Tạo/sửa công trình, duyệt phiếu xuất kho, duyệt chi phí phát sinh
  └── Xem báo cáo chi phí, tạo hóa đơn, ghi nhận thanh toán
  └── Giao việc, quản lý nhân công

staff (thủ kho / kế toán)
  └── Nhập/xuất kho, xem tồn kho
  └── Xem danh sách công nhân, xem chấm công
  └── KHÔNG duyệt phiếu, KHÔNG xem báo cáo lãi lỗ

worker (công nhân — qua mobile app)
  └── Chấm công hàng ngày
  └── Xem việc được giao
  └── Xem lịch sử lương của bản thân
  └── Tạo phiếu xuất kho (cần manager duyệt)
```

---

## 7. Roadmap

### Phase 1 — MVP Backend (hiện tại ✅)
- [x] Database schema 11 bảng
- [x] FastAPI app cấu trúc
- [x] Auth JWT (login, refresh, me)
- [x] Projects CRUD + cost summary
- [x] Docker Compose full stack
- [x] Nginx reverse proxy

### Phase 2 — Hoàn thiện API (2–3 tuần)
- [ ] Workers CRUD đầy đủ
- [ ] Tasks giao việc + cập nhật trạng thái
- [ ] Attendance chấm công (GPS + ảnh)
- [ ] Materials + Stock movements + approval flow
- [ ] Extra costs + approval flow
- [ ] Payroll tính lương tự động từ attendance
- [ ] Invoices + Payments
- [ ] Reports API (dashboard, cost per project)

### Phase 3 — Web Admin (3–4 tuần)
- [ ] Next.js 14 admin dashboard
- [ ] Dashboard tổng quan
- [ ] Quản lý công trình, nhân công
- [ ] Duyệt phiếu xuất kho
- [ ] Báo cáo chi phí + xuất Excel

### Phase 4 — Mobile App (3–4 tuần)
- [ ] React Native / Expo
- [ ] Màn hình chấm công (GPS, camera)
- [ ] Xem việc được giao
- [ ] Xem lương cá nhân
- [ ] Offline-first (chấm công khi không có mạng)

### Phase 5 — Bán lẻ & Hóa đơn điện tử
- [ ] POS bán vật liệu lẻ
- [ ] Tích hợp hóa đơn điện tử (VNPT, MISA)
- [ ] Báo giá / hợp đồng PDF

---

## 8. Cấu trúc thư mục

```
build-manager/
│
├── backend/                        FastAPI application
│   ├── app/
│   │   ├── main.py                 App entrypoint + CORS + lifespan
│   │   ├── core/
│   │   │   ├── config.py           Settings từ .env
│   │   │   ├── database.py         Async SQLAlchemy engine + session
│   │   │   └── security.py         JWT, bcrypt, RBAC dependencies
│   │   ├── models/
│   │   │   ├── __init__.py         Export tất cả models
│   │   │   ├── user.py             User, Worker, Project
│   │   │   └── project.py          Task, Attendance, Material,
│   │   │                           StockMovement, Payroll,
│   │   │                           ExtraCost, Invoice, Payment
│   │   ├── schemas/
│   │   │   └── schemas.py          Pydantic request/response schemas
│   │   ├── api/v1/
│   │   │   ├── router.py           Include tất cả routers
│   │   │   └── endpoints/
│   │   │       ├── auth.py         Login, refresh, me
│   │   │       ├── projects.py     CRUD + cost summary
│   │   │       ├── workers.py      (Phase 2)
│   │   │       ├── tasks.py        (Phase 2)
│   │   │       ├── attendance.py   (Phase 2)
│   │   │       ├── materials.py    (Phase 2)
│   │   │       ├── costs.py        (Phase 2)
│   │   │       ├── invoices.py     (Phase 2)
│   │   │       └── reports.py      (Phase 2)
│   │   └── services/               Business logic (Phase 2)
│   ├── alembic/
│   │   ├── env.py                  Async migration config
│   │   └── versions/               Migration files (auto-generated)
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend-web/                   Next.js admin (Phase 3)
├── frontend-mobile/                React Native / Expo (Phase 4)
│
├── nginx/
│   └── nginx.conf                  Reverse proxy config
│
├── docs/                           Tài liệu bổ sung
│
├── docker-compose.yml              Full stack dev
├── .env.example                    Template biến môi trường
├── .gitignore
└── README.md
```

---

## Biến môi trường

| Biến | Mặc định | Mô tả |
|---|---|---|
| `DB_PASSWORD` | `buildpass` | Mật khẩu PostgreSQL — **đổi trước khi deploy** |
| `SECRET_KEY` | *(example)* | JWT secret — **bắt buộc đổi**, min 32 ký tự |
| `DEBUG` | `false` | Bật SQL logging khi dev |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Token hết hạn sau 24h |
| `ALLOWED_ORIGINS` | localhost | Danh sách domain được phép CORS |

---

## Lưu ý bảo mật

- Đổi `SECRET_KEY` và `DB_PASSWORD` trước khi deploy lên server thật
- Đóng port `5432` (PostgreSQL) trong production — chỉ để mở khi dev
- Dùng HTTPS — cấu hình Let's Encrypt qua Certbot với Nginx
- Không commit file `.env` lên Git (đã có trong `.gitignore`)

---

*BuildManager v1.0 — Được thiết kế cho công ty xây dựng quy mô 5–20 người*
