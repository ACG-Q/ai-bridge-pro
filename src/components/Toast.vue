<script lang="ts" setup>
interface Props {
  message: string;
  type?: 'success' | 'warning' | 'error' | 'info';
  duration?: number;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'info',
  duration: 2000,
});

const emit = defineEmits<{
  close: [];
}>();

const typeClass = `toast-${props.type}`;

setTimeout(() => {
  emit('close');
}, props.duration);
</script>

<template>
  <Teleport to="body">
    <Transition name="toast">
      <div v-if="message" :class="['toast', typeClass]">
        <span class="toast-icon">
          <template v-if="type === 'success'">✅</template>
          <template v-else-if="type === 'warning'">⚠️</template>
          <template v-else-if="type === 'error'">❌</template>
          <template v-else>ℹ️</template>
        </span>
        <span class="toast-message">{{ message }}</span>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.toast {
  position: fixed;
  bottom: var(--spacing-4xl);
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-overlay-dark);
  backdrop-filter: blur(var(--blur-xs));
  color: var(--color-white);
  padding: var(--spacing-lg) var(--spacing-4xl);
  border-radius: var(--radius-6xl);
  font-size: var(--font-size-base);
  z-index: 10001;
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  box-shadow: var(--shadow-lg);
  white-space: nowrap;
}

.toast-icon {
  font-size: var(--font-size-lg);
}

.toast-message {
  flex: 1;
}

.toast-success {
  border-left: var(--border-width-thick) solid var(--color-success);
}

.toast-warning {
  border-left: var(--border-width-thick) solid var(--color-warning);
}

.toast-error {
  border-left: var(--border-width-thick) solid var(--color-danger);
}

.toast-info {
  border-left: var(--border-width-thick) solid var(--color-info);
}

.toast-enter-active,
.toast-leave-active {
  transition: all var(--transition-slow);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-20px);
}
</style>
