# 🚀 Quick Start Guide - K6 Performance Testing

Hướng dẫn nhanh để bắt đầu với K6 trong 10 phút!

## ⚡ Bước 1: Cài đặt K6 (2 phút)

### Windows
```powershell
# Sử dụng Chocolatey
choco install k6

# Hoặc Windows Package Manager
winget install k6
```

### macOS
```bash
brew install k6
```

### Linux
```bash
# Ubuntu/Debian
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

### Kiểm tra cài đặt
```bash
k6 version
```

## 📂 Bước 2: Khởi tạo Project (1 phút)

```bash
# Clone project này
git clone <your-repo-url>
cd k6-project

# Hoặc tạo thư mục mới
mkdir my-k6-tests
cd my-k6-tests
```

## 🎯 Bước 3: Chạy Test Đầu Tiên (2 phút)

### Test đơn giản nhất

Tạo file `simple-test.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    vus: 10,        // 10 virtual users
    duration: '30s', // chạy trong 30 giây
};

export default function () {
    const res = http.get('https://test-api.k6.io/public/crocodiles/');
    
    check(res, {
        'status is 200': (r) => r.status === 200,
        'response time < 500ms': (r) => r.timings.duration < 500,
    });
    
    sleep(1);
}
```

Chạy test:
```bash
k6 run simple-test.js
```

### Kết quả mong đợi

```
     ✓ status is 200
     ✓ response time < 500ms

     checks.........................: 100.00% ✓ 300 ✗ 0
     data_received..................: 87 kB   2.9 kB/s
     data_sent......................: 15 kB   500 B/s
     http_req_duration..............: avg=142ms min=98ms med=135ms max=289ms p(95)=201ms p(99)=256ms
     http_reqs......................: 300     10/s
     vus............................: 10      min=10 max=10
```

## 🔄 Bước 4: Chạy Các Test Có Sẵn (3 phút)

### Load Test - Tải bình thường
```bash
k6 run tests/scenarios/load-test.js
```

**Mô tả**: Test với 100 concurrent users trong 5 phút

### Stress Test - Tăng dần tải
```bash
k6 run tests/scenarios/stress-test.js
```

**Mô tả**: Tăng từ 100 lên 500 users để tìm breaking point

### Spike Test - Tải đột biến
```bash
k6 run tests/scenarios/spike-test.js
```

**Mô tả**: Mô phỏng traffic đột ngột tăng (flash sale)

## 📊 Bước 5: Xem Kết Quả (2 phút)

### Output cơ bản (Console)
```bash
k6 run tests/scenarios/load-test.js
```

### Export ra JSON
```bash
k6 run --out json=results/my-test.json tests/scenarios/load-test.js
```

### Export summary
```bash
k6 run --summary-export=results/summary.json tests/scenarios/load-test.js
```

### Với custom environment
```bash
k6 run -e BASE_URL=https://your-api.com tests/scenarios/load-test.js
```

## 🎨 Bonus: Setup Dashboard (Optional)

### Khởi động Grafana + InfluxDB

```bash
# Start monitoring stack
docker-compose up -d

# Chờ services khởi động (30 giây)
docker-compose ps

# Chạy test với output tới InfluxDB
k6 run --out influxdb=http://localhost:8086/k6 tests/scenarios/load-test.js
```

### Truy cập Dashboard

1. Mở browser: **http://localhost:3000**
2. Login: `admin` / `admin`
3. Vào **Dashboards** → **K6 Performance Testing**
4. Xem real-time metrics!

## 📋 Tóm tắt các lệnh hay dùng

```bash
# Chạy test cơ bản
k6 run script.js

# Với số VUs và duration tùy chỉnh
k6 run --vus 50 --duration 1m script.js

# Với stages
k6 run --stage 1m:10,3m:50,1m:0 script.js

# Export kết quả
k6 run --out json=results.json script.js

# Với environment variable
k6 run -e MY_VAR=value script.js

# Quiet mode (ít output hơn)
k6 run --quiet script.js

# Verbose mode (nhiều logs)
k6 run --verbose script.js

# Chạy với tags
k6 run --tag testid=001 --tag env=staging script.js
```

## 🎯 Các Test Scenarios Có Sẵn

| Script | Mô tả | Thời gian | VUs |
|--------|-------|-----------|-----|
| `load-test.js` | Load testing cơ bản | 9 phút | 0→100→0 |
| `stress-test.js` | Tìm breaking point | 22 phút | 0→500→0 |
| `spike-test.js` | Traffic đột biến | 10 phút | Spikes to 1000 |
| `auth-session.js` | Authentication flow | 2 phút | 50 |
| `data-driven.js` | Data-driven testing | 5 phút | 20 |
| `complex-workflow.js` | E-commerce journey | 5 phút | 35 |

## ✅ Checklist

- [ ] K6 đã cài đặt thành công (`k6 version`)
- [ ] Chạy được simple test
- [ ] Chạy được load test có sẵn
- [ ] Hiểu output và metrics cơ bản
- [ ] (Optional) Setup được Grafana dashboard

## 🚦 Next Steps

### Beginner
1. Đọc [README.md](README.md) để hiểu cấu trúc project
2. Tìm hiểu về [Checks và Thresholds](README.md#44-cấu-hình-checks-và-thresholds)
3. Thử modify test scenarios có sẵn

### Intermediate
1. Tạo test cho API của bạn
2. Setup [CI/CD integration](README.md#47-tích-hợp-k6-với-cicd-pipeline)
3. Tìm hiểu [Custom Metrics](README.md#452-custom-metrics-và-tags)

### Advanced
1. Xây dựng [Complex Workflows](tests/advanced/complex-workflow.js)
2. Setup [Monitoring Stack](README.md#48-monitoring-và-alerting)
3. Performance regression testing trong CI/CD

## 🆘 Gặp vấn đề?

### Test fails với error rate cao
- Kiểm tra API có đang chạy không
- Giảm số VUs xuống
- Tăng think time (sleep)

### Không kết nối được InfluxDB
```bash
# Check services
docker-compose ps

# Xem logs
docker-compose logs influxdb

# Restart
docker-compose restart influxdb
```

### Test chạy quá nhanh/chậm
```bash
# Chạy với duration ngắn hơn
k6 run --duration 10s script.js

# Hoặc giảm số VUs
k6 run --vus 1 script.js
```

## 📚 Resources

- [K6 Documentation](https://k6.io/docs/)
- [K6 Examples](https://k6.io/docs/examples/)
- [Best Practices](https://k6.io/docs/testing-guides/best-practices/)
- [Community Forum](https://community.k6.io/)

---

**Chúc bạn load testing hiệu quả! 🎉**

Nếu có câu hỏi, mở issue hoặc tham gia [K6 Community](https://community.k6.io/).

