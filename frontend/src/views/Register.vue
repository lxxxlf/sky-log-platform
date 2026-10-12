<template>
  <div class="login-page">
    <div class="register-box">
      <div class="logo">
        <div class="logo-icon">☁</div>
        <h2>注册账号</h2>
      </div>
      <p class="sub">开始记录属于你的天空</p>

      <el-form ref="formRef" :model="form" :rules="rules" size="large">
        <el-form-item prop="username">
          <el-input v-model="form.username" placeholder="用户名" :prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="nickname">
          <el-input v-model="form.nickname" placeholder="昵称（选填）" :prefix-icon="Avatar" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" type="password" placeholder="密码（至少 6 位）" :prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item prop="confirm">
          <el-input v-model="form.confirm" type="password" placeholder="确认密码" :prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="submit-btn" :loading="loading" @click="onSubmit">
            注 册
          </el-button>
        </el-form-item>
      </el-form>

      <div class="to-login">
        已有账号？<router-link to="/login">返回登录</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock, Avatar } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const router = useRouter()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const form = ref({ username: '', nickname: '', password: '', confirm: '' })

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' }
  ],
  confirm: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: (_, v, cb) => (v === form.value.password ? cb() : cb(new Error('两次密码不一致'))),
      trigger: 'blur'
    }
  ]
}

async function onSubmit() {
  await formRef.value.validate()
  loading.value = true
  try {
    await userStore.register(form.value)
    ElMessage.success('注册成功')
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
  align-items: center;
  justify-content: center;
  background: linear-gradient(150deg, #1e3a5f, #4a8fa8);
}

.register-box {
  width: 400px;
  background: #fff;
  border-radius: 12px;
  padding: 34px 36px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;

  .logo-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: linear-gradient(135deg, #16a34a, #22c55e);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 21px;
    color: #fff;
  }

  h2 {
    font-size: 21px;
    margin: 0;
    font-weight: 600;
  }
}

.sub {
  font-size: 13px;
  color: var(--sk-text-secondary);
  margin: 0 0 24px 0;
}

.submit-btn {
  width: 100%;
  background: var(--sk-primary);
  border-color: var(--sk-primary);
  font-size: 15px;
  height: 44px;
}

.to-login {
  text-align: center;
  margin-top: 16px;
  font-size: 13px;
  color: var(--sk-text-secondary);

  a {
    color: var(--sk-primary);
    text-decoration: none;
  }
}
</style>
