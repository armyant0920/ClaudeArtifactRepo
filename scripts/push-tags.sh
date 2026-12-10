#!/bin/sh
# 在本機的 clone 執行一次：建立並推送版本 tag。
# 原因：Claude 的雲端工作環境不允許推送 tag（網路代理回 403），所以 tag 由這份腳本補上。
# 之後每次發版，Claude 會在這裡追加一行。可以重複執行，已存在的 tag 會略過。
set -e
git fetch origin
t(){ git rev-parse -q --verify "refs/tags/$1" >/dev/null || git tag -a "$1" "$2" -m "$1"; }
t multi-role/v0.1.0 cabe20b
t multi-role/v0.2.0 33700b2
t multi-role/v0.2.1 446d48a
t multi-role/v0.3.0 f542963
t multi-role/v0.4.0 2417ab8
t multi-role/v0.5.0 82c8683
t snake/v0.1.0 9ea3584
t multi-role/v1.0.0 d504785
t snake/v1.0.0 d504785
git push origin --tags
