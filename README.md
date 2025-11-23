# Chương 4: Áp dụng K6 vào dự án thực tế

## 📋 Mục lục

- [4.1 Tổng quan về bối cảnh dự án](#41-tổng-quan-về-bối-cảnh-dự-án)
- [4.2 Cài đặt môi trường và khởi tạo K6](#42-cài-đặt-môi-trường-và-khởi-tạo-k6)
- [4.3 Xây dựng test scenarios cơ bản](#43-xây-dựng-test-scenarios-cơ-bản)
- [4.4 Cấu hình Checks và Thresholds](#44-cấu-hình-checks-và-thresholds)
- [4.5 Thu thập và phân tích Metrics](#45-thu-thập-và-phân-tích-metrics)
- [4.6 Các kịch bản kiểm thử nâng cao](#46-các-kịch-bản-kiểm-thử-nâng-cao)
- [4.7 Tích hợp K6 với CI/CD pipeline](#47-tích-hợp-k6-với-cicd-pipeline)
- [4.8 Monitoring và Alerting](#48-monitoring-và-alerting)

---

## 4.1 Tổng quan về bối cảnh dự án

### Bối cảnh
Chúng ta sẽ áp dụng K6 để kiểm thử hiệu năng cho một **E-commerce API** bao gồm:
- **User Service**: Đăng ký, đăng nhập, quản lý profile
- **Product Service**: Tìm kiếm, xem chi tiết sản phẩm
- **Cart Service**: Thêm/xóa sản phẩm vào giỏ hàng
- **Order Service**: Đặt hàng, thanh toán
- **Review Service**: Đánh giá, nhận xét sản phẩm

### Mục tiêu kiểm thử
- ✅ Đảm bảo API xử lý được **1000 concurrent users**
- ✅ Response time trung bình < **500ms**
- ✅ Error rate < **1%**
- ✅ Throughput đạt **500 requests/second**

### Kiến trúc dự án
```
k6-kiem-thu/
├── tests/                      # Test scripts
│   ├── basic/                  # Basic scenarios
│   │   ├── load-test.js
│   │   ├── stress-test.js
│   │   └── spike-test.js
│   ├── advanced/               # Advanced scenarios
│   │   ├── auth-flow.js
│   │   ├── checkout-flow.js
│   │   └── data-driven-test.js
│   └── utils/                  # Helper functions
│       ├── auth.js
│       ├── helpers.js
│       └── config.js
├── data/                       # Test data
│   ├── users.json
│   ├── products.json
│   └── scenarios.json
├── config/                     # Configuration files
│   ├── thresholds.js
│   ├── options.js
│   └── environments.js
├── ci/                         # CI/CD configs
│   ├── github-actions.yml
│   └── gitlab-ci.yml
├── monitoring/                 # Monitoring configs
│   ├── grafana-dashboard.json
│   └── docker-compose.yml
├── reports/                    # Test reports
└── package.json
```

---

## 4.2 Cài đặt môi trường và khởi tạo K6

### 4.2.1 Cài đặt K6

#### Windows (Chocolatey)
```powershell
# Cài đặt Chocolatey nếu chưa có
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Cài đặt K6
choco install k6
```

#### Windows (Manual Download)
```powershell
# Download từ GitHub releases
# https://github.com/grafana/k6/releases
# Giải nén và thêm vào PATH
```

#### MacOS (Homebrew)
```bash
brew install k6
```

#### Linux (Debian/Ubuntu)
```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

#### Kiểm tra cài đặt
```bash
k6 version
```

### 4.2.2 Cấu trúc project và tổ chức test scripts

Project này được tổ chức theo best practices:
- **tests/basic/**: Các test cơ bản (load, stress, spike)
- **tests/advanced/**: Các test nâng cao (workflows phức tạp)
- **tests/utils/**: Các hàm tiện ích tái sử dụng
- **data/**: Dữ liệu test (JSON, CSV)
- **config/**: Cấu hình thresholds, options
- **ci/**: CI/CD integration configs
- **monitoring/**: Grafana, InfluxDB configs

---

## 4.3 Xây dựng test scenarios cơ bản

### 4.3.1 Load Testing - Kiểm thử với tải thông thường

Load testing mô phỏng số lượng người dùng thông thường để kiểm tra hiệu năng baseline.

**File**: `tests/basic/load-test.js`

### 4.3.2 Stress Testing - Kiểm thử với tải vượt ngưỡng

Stress testing tăng dần tải để tìm điểm giới hạn của hệ thống.

**File**: `tests/basic/stress-test.js`

### 4.3.3 Spike Testing - Kiểm thử với tải đột biến

Spike testing mô phỏng tình huống tải tăng đột ngột (flash sales, viral content).

**File**: `tests/basic/spike-test.js`

---

## 4.4 Cấu hình Checks và Thresholds

### 4.4.1 Định nghĩa tiêu chí thành công

**Checks**: Kiểm tra điều kiện trong test
**Thresholds**: Định nghĩa ngưỡng pass/fail cho test

**File**: `config/thresholds.js`

### 4.4.2 Thiết lập ngưỡng cảnh báo

Thresholds giúp tự động fail test nếu metrics không đạt yêu cầu.

---

## 4.5 Thu thập và phân tích Metrics

### 4.5.1 Built-in Metrics

K6 cung cấp các metrics mặc định:
- `http_req_duration`: Response time
- `http_req_failed`: Error rate
- `http_reqs`: Throughput
- `iterations`: Số lần chạy test
- `vus`: Virtual users

### 4.5.2 Custom Metrics và Tags

Tạo custom metrics để theo dõi business metrics.

### 4.5.3 Xuất kết quả sang các định dạng

```bash
# JSON
k6 run --out json=reports/results.json tests/basic/load-test.js

# CSV
k6 run --out csv=reports/results.csv tests/basic/load-test.js

# InfluxDB
k6 run --out influxdb=http://localhost:8086/k6 tests/basic/load-test.js

# Grafana Cloud
k6 run --out cloud tests/basic/load-test.js
```

---

## 4.6 Các kịch bản kiểm thử nâng cao

### 4.6.1 Authentication và Session handling

**File**: `tests/advanced/auth-flow.js`

### 4.6.2 Parameterization và Data-driven testing

**File**: `tests/advanced/data-driven-test.js`

### 4.6.3 Test API workflows phức tạp

**File**: `tests/advanced/checkout-flow.js`

---

## 4.7 Tích hợp K6 với CI/CD pipeline

### 4.7.1 Tích hợp với GitHub Actions/GitLab CI

**GitHub Actions**: `.github/workflows/performance-test.yml`
**GitLab CI**: `.gitlab-ci.yml`

### 4.7.2 Automated performance regression testing

CI/CD sẽ tự động chạy performance tests và fail nếu có regression.

---

## 4.8 Monitoring và Alerting

### 4.8.1 Kết nối K6 với Grafana/Prometheus

**File**: `monitoring/docker-compose.yml`

```bash
# Khởi động monitoring stack
cd monitoring
docker-compose up -d

# Chạy test và gửi metrics tới InfluxDB
k6 run --out influxdb=http://localhost:8086/k6 tests/basic/load-test.js
```

### 4.8.2 Thiết lập dashboard và cảnh báo

- **Grafana Dashboard**: http://localhost:3000
- **Default credentials**: admin/admin
- Import dashboard từ `monitoring/grafana-dashboard.json`

---

## 4.9 Tổng kết

### Chạy các test

```bash
# Load test
k6 run tests/basic/load-test.js

# Stress test
k6 run tests/basic/stress-test.js

# Spike test
k6 run tests/basic/spike-test.js

# Authentication flow
k6 run tests/advanced/auth-flow.js

# Checkout flow
k6 run tests/advanced/checkout-flow.js

# Data-driven test
k6 run tests/advanced/data-driven-test.js
```

### Best Practices

1. ✅ **Tổ chức test theo modules**: Tách riêng helpers, configs, data
2. ✅ **Sử dụng environment variables**: Không hardcode URLs, credentials
3. ✅ **Định nghĩa thresholds rõ ràng**: Pass/fail criteria
4. ✅ **Monitor metrics liên tục**: Grafana, InfluxDB
5. ✅ **Integrate với CI/CD**: Tự động phát hiện regression
6. ✅ **Version control test data**: Git tracking
7. ✅ **Document scenarios**: README, comments trong code

### Kết quả mong đợi

Sau khi hoàn thành chương 4, bạn sẽ:
- ✅ Hiểu cách cài đặt và cấu hình K6
- ✅ Viết được các test scenarios cơ bản và nâng cao
- ✅ Cấu hình checks, thresholds, custom metrics
- ✅ Tích hợp K6 với CI/CD pipeline
- ✅ Thiết lập monitoring với Grafana/InfluxDB
- ✅ Áp dụng K6 vào dự án thực tế

---

## 📚 Tài liệu tham khảo

- [K6 Official Documentation](https://k6.io/docs/)
- [K6 Examples](https://github.com/grafana/k6-learn)
- [Grafana K6 Cloud](https://k6.io/cloud/)
- [Performance Testing Best Practices](https://k6.io/docs/testing-guides/)

---

**Author**: K6 Performance Testing Tutorial
**Version**: 1.0.0
**Last Updated**: 2025-01-13
