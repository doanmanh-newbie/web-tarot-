"""Cấu hình chung cho test. Đặt biến môi trường TRƯỚC khi app được import."""
import os

os.environ.setdefault("APP_ENV", "development")
os.environ.setdefault("JWT_SECRET", "test-secret-test-secret-test-secret-0123456789")
os.environ["DAILY_READING_LIMIT"] = "3"  # test quota giả định 3 lượt/ngày, không phụ thuộc .env trên máy dev
