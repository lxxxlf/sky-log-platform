<template>
  <div class="empty-page">
    <el-result icon="warning" title="页面不存在" sub-title="你访问的页面可能已被移除或从未存在">
      <template #extra>
        <el-button type="primary" @click="$router.push('/dashboard')">返回首页</el-button>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.empty-page {
  padding: 80px 0;
}
</style>
