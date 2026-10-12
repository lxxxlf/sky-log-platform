import { defineStore } from 'pinia'
import { authApi } from '@/api'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('sk_token') || '',
    user: JSON.parse(localStorage.getItem('sk_user') || '{}').user || null
  }),
  getters: {
    isLogin: (state) => !!state.token,
    isAdmin: (state) => state.user?.role === 'ADMIN',
    nickname: (state) => state.user?.nickname || state.user?.username || '未登录'
  },
  actions: {
    async login(payload) {
      const res = await authApi.login(payload)
      this.token = res.token
      this.user = res.user
      localStorage.setItem('sk_token', res.token)
      localStorage.setItem('sk_user', JSON.stringify({ user: res.user }))
      return res
    },
    async register(payload) {
      const res = await authApi.register(payload)
      this.token = res.token
      this.user = res.user
      localStorage.setItem('sk_token', res.token)
      localStorage.setItem('sk_user', JSON.stringify({ user: res.user }))
      return res
    },
    logout() {
      this.token = ''
      this.user = null
      localStorage.removeItem('sk_token')
      localStorage.removeItem('sk_user')
    }
  }
})
