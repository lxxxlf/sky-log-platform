<template>
  <div class="login-page">
    <div class="login-visual">
      <div class="visual-content">
        <div class="brand">
          <div class="brand-icon">☁</div>
          <div>
            <h1>天空状态记录与可视化平台</h1>
            <p>Sky State Record & Visualization Platform</p>
          </div>
        </div>
        <ul class="feature-list">
          <li>
            <el-icon><Picture /></el-icon>
            <div>
              <strong>照片归档</strong>
              <span>自动读取 EXIF 拍摄时间，三种方式定位拍摄地点</span>
            </div>
          </li>
          <li>
            <el-icon><Sunny /></el-icon>
            <div>
              <strong>气象绑定</strong>
              <span>按时刻与经纬度自动拉取云量、温度、湿度、风速、能见度</span>
            </div>
          </li>
          <li>
            <el-icon><TrendCharts /></el-icon>
            <div>
              <strong>趋势可视化</strong>
              <span>云量折线、阴晴占比、月度热力、相关性散点与年度报告</span>
            </div>
          </li>
          <li>
            <el-icon><MagicStick /></el-icon>
            <div>
              <strong>智能助手</strong>
              <span>规则引擎算晚霞指数，DeepSeek 生成描述与拍摄建议</span>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <div class="login-form-wrap">
      <div class="login-form">
        <h2>欢迎回来</h2>
        <p class="sub">登录后开始记录你的天空</p>

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="onSubmit">
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="用户名" :prefix-icon="User" />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" class="submit-btn" :loading="loading" @click="onSubmit">
              登 录
            </el-button>
          </el-form-item>
        </el-form>

        <div class="demo-tip">
          <el-icon><InfoFilled /></el-icon>
          演示账号：<b>admin</b> / <b>admin123</b>（当前为 Mock 模式，无需真实后端）
        </div>

        <div class="to-register">
          还没有账号？
          <router-link to="/register">立即注册</router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const router = useRouter()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const form = ref({ username: 'admin', password: 'admin123' })

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function onSubmit() {
  await formRef.value.validate()
  loading.value = true
  try {
    await userStore.login(form.value)
    ElMessage.success('登录成功')
    router.push('/dashboard')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
.login-page {
  height: 100vh;
  display: flex;
}

.login-visual {
  flex: 1;
  background: linear-gradient(150deg, #1e3a5f 0%, #2d5f8a 40%, #4a8fa8 100%);
  display: flex;
  align-items: center;
  padding: 0 8%;
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    right: -80px;
    top: -80px;
    width: 380px;
    height: 380px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.05);
  }

  &::before {
    content: '';
    position: absolute;
    left: -60px;
    bottom: -100px;
    width: 300px;
    height: 300px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.04);
  }
}

.visual-content {
  position: relative;
  z-index: 1;
  color: #fff;
  max-width: 520px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 44px;

  .brand-icon {
    width: 54px;
    height: 54px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.16);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
  }

  h1 {
    font-size: 26px;
    margin: 0 0 5px 0;
    font-weight: 600;
  }

  p {
    margin: 0;
    font-size: 13px;
    opacity: 0.75;
  }
}

.feature-list {
  list-style: none;
  padding: 0;
  margin: 0;

  li {
    display: flex;
    gap: 14px;
    margin-bottom: 26px;
    align-items: flex-start;
  }

  .el-icon {
    font-size: 20px;
    margin-top: 2px;
    opacity: 0.9;
    flex-shrink: 0;
  }

  strong {
    display: block;
    font-size: 15px;
    margin-bottom: 4px;
    font-weight: 500;
  }

  span {
    font-size: 13px;
    opacity: 0.75;
    line-height: 1.6;
  }
}

.login-form-wrap {
  width: 440px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  padding: 0 40px;
}

.login-form {
  width: 100%;

  h2 {
    font-size: 24px;
    margin: 0 0 6px 0;
    font-weight: 600;
  }

  .sub {
    font-size: 14px;
    color: var(--sk-text-secondary);
    margin: 0 0 28px 0;
  }
}

.submit-btn {
  width: 100%;
  background: var(--sk-primary);
  border-color: var(--sk-primary);
  font-size: 15px;
  height: 44px;

  &:hover {
    background: var(--sk-primary-light);
    border-color: var(--sk-primary-light);
  }
}

.demo-tip {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 12px;
  padding: 9px 12px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.to-register {
  text-align: center;
  margin-top: 18px;
  font-size: 13px;
  color: var(--sk-text-secondary);

  a {
    color: var(--sk-primary);
    text-decoration: none;
    font-weight: 500;
  }
}

@media (max-width: 900px) {
  .login-visual {
    display: none;
  }
  .login-form-wrap {
    width: 100%;
  }
}
</style>
