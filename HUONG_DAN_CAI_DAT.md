# Hướng dẫn cài đặt K6 Performance Testing

## Mục lục
1. [Cài đặt K6](#cài-đặt-k6)
2. [Cấu trúc Project](#cấu-trúc-project)
3. [Chạy Tests](#chạy-tests)
4. [Thiết lập Monitoring](#thiết-lập-monitoring)
5. [CI/CD Integration](#cicd-integration)

---

## Cài đặt K6

### Windows

#### Phương pháp 1: Sử dụng Chocolatey (Khuyến nghị)

```powershell
# Cài đặt Chocolatey (nếu chưa có)
Set-ExecutionPolicy Bypass -Scope Process -Force
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Cài đặt K6
choco install k6

# Kiểm tra cài đặt
k6 version
```

#### Phương pháp 2: Download trực tiếp

1. Truy cập: https://github.com/grafana/k6/releases
2. Download file `.msi` cho Windows
3. Chạy installer
4. Thêm K6 vào PATH (nếu cần)

### macOS

```bash
# Sử dụng Homebrew
brew install k6

# Kiểm tra cài đặt
k6 version
```

### Linux

#### Ubuntu/Debian

```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

#### Fedora/CentOS

```bash
sudo dnf install https://dl.k6.io/rpm/repo.rpm
sudo dnf install k6
```

### Docker

```bash
# Pull K6 image
docker pull grafana/k6:latest

# Chạy K6 test
docker run -i grafana/k6:latest run - <script.js
```

---

## Cấu trúc Project

```
k6-kiem-thu/
├── README.md                   # Tài liệu chính
├── HUONG_DAN_CAI_DAT.md       # Hướng dẫn này
├── package.json                # NPM scripts
├── .gitignore                  # Git ignore
│
├── tests/                      # Test scripts
│   ├── basic/                  # Basic scenarios
│   │   ├── load-test.js       # Load testing
│   │   ├── stress-test.js     # Stress testing
│   │   └── spike-test.js      # Spike testing
│   │
│   ├── advanced/               # Advanced scenarios
│   │   ├── auth-flow.js       # Authentication flow
│   │   ├── checkout-flow.js   # E-commerce checkout
│   │   └── data-driven-test.js # Data-driven testing
│   │
│   └── utils/                  # Helper functions
│       ├── config.js          # Configuration
│       ├── helpers.js         # Helper functions
│       └── auth.js            # Auth helpers
│
├── data/                       # Test data
│   ├── users.json             # User data
│   ├── products.json          # Product data
│   └── scenarios.json         # Scenario configs
│
├── config/                     # Configuration files
│   └── thresholds.js          # Thresholds config
│
├── ci/                         # CI/CD configs
│   ├── .github/workflows/     # GitHub Actions
│   └── .gitlab-ci.yml         # GitLab CI
│
├── monitoring/                 # Monitoring stack
│   ├── docker-compose.yml     # Docker compose
│   ├── grafana-dashboard.json # Grafana dashboard
│   └── README.md              # Monitoring guide
│
└── reports/                    # Test reports
    └── .gitkeep
```

---

## Chạy Tests

### 1. Clone Repository

```bash
git clone <repository-url>
cd k6-kiem-thu
```

### 2. Chạy Basic Tests

#### Load Test
```bash
k6 run tests/basic/load-test.js
```

#### Stress Test
```bash
k6 run tests/basic/stress-test.js
```

#### Spike Test
```bash
k6 run tests/basic/spike-test.js
```

### 3. Chạy Advanced Tests

#### Authentication Flow
```bash
k6 run tests/advanced/auth-flow.js
```

#### Checkout Flow
```bash
k6 run tests/advanced/checkout-flow.js
```

#### Data-Driven Test
```bash
k6 run tests/advanced/data-driven-test.js
```

### 4. Chạy với Options

#### Thay đổi số Virtual Users
```bash
k6 run --vus 100 --duration 5m tests/basic/load-test.js
```

#### Xuất kết quả ra JSON
```bash
k6 run --out json=reports/results.json tests/basic/load-test.js
```

#### Chạy với environment variables
```bash
# Windows PowerShell
$env:ENVIRONMENT="production"
k6 run tests/basic/load-test.js

# macOS/Linux
ENVIRONMENT=production k6 run tests/basic/load-test.js
```

### 5. Sử dụng NPM Scripts

```bash
# Load test
npm run test:load

# Stress test
npm run test:stress

# Spike test
npm run test:spike

# Auth flow
npm run test:auth

# Checkout flow
npm run test:checkout

# Data-driven
npm run test:data-driven

# Chạy tất cả basic tests
npm run test:all
```

---

## Thiết lập Monitoring

### 1. Yêu cầu

- Docker
- Docker Compose

### 2. Khởi động Monitoring Stack

```bash
# Di chuyển vào thư mục monitoring
cd monitoring

# Khởi động services
docker-compose up -d

# Kiểm tra trạng thái
docker-compose ps
```

### 3. Truy cập Dashboards

- **Grafana**: http://localhost:3000
  - Username: `admin`
  - Password: `admin`

- **InfluxDB**: http://localhost:8086
  - Username: `admin`
  - Password: `admin123456`

### 4. Chạy Test với InfluxDB Output

```bash
# Set environment variables
export K6_INFLUXDB_ORGANIZATION=k6org
export K6_INFLUXDB_BUCKET=k6
export K6_INFLUXDB_TOKEN=k6-token-secret

# Chạy test
k6 run --out influxdb=http://localhost:8086 tests/basic/load-test.js
```

### 5. Import Grafana Dashboard

1. Truy cập Grafana: http://localhost:3000
2. Login (admin/admin)
3. Go to **Dashboards** → **Import**
4. Upload file `monitoring/grafana-dashboard.json`
5. Select datasource: **InfluxDB**
6. Click **Import**

---

## CI/CD Integration

### GitHub Actions

File đã được chuẩn bị sẵn tại: `.github/workflows/performance-test.yml`

#### Chạy manual workflow

1. Truy cập repository trên GitHub
2. Go to **Actions** tab
3. Select **K6 Performance Testing** workflow
4. Click **Run workflow**
5. Chọn options:
   - Test type: load/stress/spike/all
   - Environment: development/staging/production

#### Tự động chạy

Workflow sẽ tự động chạy khi:
- Push code lên `main` hoặc `develop` branch
- Tạo Pull Request
- Theo lịch (mỗi ngày lúc 2 AM)

### GitLab CI

File đã được chuẩn bị sẵn tại: `.gitlab-ci.yml`

#### Kích hoạt

Workflow tự động chạy khi:
- Push code lên `main` hoặc `develop`
- Tạo Merge Request
- Scheduled pipelines

#### Xem kết quả

1. Truy cập project trên GitLab
2. Go to **CI/CD** → **Pipelines**
3. Click vào pipeline để xem chi tiết
4. Download artifacts để xem reports

---

## Troubleshooting

### K6 không chạy được

```bash
# Kiểm tra version
k6 version

# Kiểm tra PATH
# Windows
where k6

# macOS/Linux
which k6
```

### File not found errors

```bash
# Đảm bảo đang ở đúng thư mục project
pwd

# Kiểm tra file tồn tại
ls tests/basic/load-test.js
```

### InfluxDB connection errors

```bash
# Kiểm tra Docker containers
docker ps

# Xem logs
docker logs k6-influxdb

# Test connection
curl http://localhost:8086/health
```

### Port conflicts

```bash
# Kiểm tra port đang sử dụng
# Windows
netstat -ano | findstr "3000"

# macOS/Linux
lsof -i :3000

# Thay đổi port trong docker-compose.yml nếu cần
```

---

## Best Practices

### 1. Tổ chức Tests

- Đặt tên file rõ ràng: `feature-test-type.js`
- Group related tests trong thư mục
- Sử dụng helpers để tái sử dụng code

### 2. Version Control

- Commit test data
- Gitignore reports và sensitive data
- Document changes trong commit messages

### 3. Environment Configuration

- Sử dụng environment variables
- Tách config cho từng môi trường
- Không hardcode credentials

### 4. Monitoring

- Luôn chạy tests với monitoring
- Set up alerts cho metrics quan trọng
- Archive test results

### 5. CI/CD

- Chạy smoke tests trong PR
- Full test suite trên main branch
- Scheduled tests để phát hiện regression

---

## Tài nguyên học thêm

### Documentation
- [K6 Official Docs](https://k6.io/docs/)
- [K6 Examples](https://github.com/grafana/k6-learn)
- [K6 Community](https://community.k6.io/)

### Video Tutorials
- [K6 YouTube Channel](https://www.youtube.com/c/k6test)
- [Grafana K6 Webinars](https://grafana.com/about/events/)

### Blog Posts
- [K6 Blog](https://k6.io/blog/)
- [Performance Testing Guides](https://k6.io/docs/testing-guides/)

---

## Hỗ trợ

Nếu gặp vấn đề:
1. Kiểm tra [K6 Documentation](https://k6.io/docs/)
2. Tìm kiếm trên [K6 Community Forum](https://community.k6.io/)
3. Xem [GitHub Issues](https://github.com/grafana/k6/issues)
4. Tạo issue mới nếu cần

---

**Chúc bạn kiểm thử hiệu quả!** 🚀

