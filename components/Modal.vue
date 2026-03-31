<script lang="ts" setup>
interface Props {
  modelValue: boolean;
  title?: string;
  showClose?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showClose: true,
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  close: [];
}>();

const handleClose = () => {
  emit('update:modelValue', false);
  emit('close');
};

const handleOverlayClick = (event: MouseEvent) => {
  if (event.target === event.currentTarget) {
    handleClose();
  }
};
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="modelValue" class="modal-overlay" @click="handleOverlayClick">
        <div class="modal-container">
          <div v-if="title" class="modal-header">
            <h3 class="modal-title">{{ title }}</h3>
            <button v-if="showClose" class="modal-close" @click="handleClose">
              ×
            </button>
          </div>
          <div class="modal-body">
            <slot></slot>
          </div>
          <div v-if="$slots.footer" class="modal-footer">
            <slot name="footer"></slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--color-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.modal-container {
  background: var(--color-bg-primary);
  border-radius: var(--radius-4xl);
  width: 90%;
  max-width: 500px;
  max-height: 90vh;
  overflow: hidden;
  box-shadow: var(--shadow-modal);
  border: var(--border-width) solid var(--color-border);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--spacing-4xl);
  border-bottom: var(--border-width) solid var(--color-border);
}

.modal-title {
  margin: 0;
  font-size: var(--font-size-xl);
  font-weight: 600;
  color: var(--color-text-primary);
}

.modal-close {
  background: none;
  border: none;
  color: var(--color-text-secondary);
  font-size: var(--font-size-3xl);
  cursor: pointer;
  width: var(--spacing-7xl);
  height: var(--spacing-7xl);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-3xl);
  transition: all var(--transition-base);
}

.modal-close:hover {
  background: var(--color-bg-secondary);
  color: var(--color-danger);
}

.modal-body {
  padding: var(--spacing-4xl);
  max-height: calc(90vh - 200px);
  overflow-y: auto;
}

.modal-footer {
  padding: var(--spacing-2xl) var(--spacing-4xl);
  border-top: var(--border-width) solid var(--color-border);
  display: flex;
  justify-content: flex-end;
  gap: var(--spacing-lg);
}

.modal-enter-active,
.modal-leave-active {
  transition: all var(--transition-slow);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
}
</style>
