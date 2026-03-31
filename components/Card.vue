<script lang="ts" setup>
interface Props {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  padding?: 'small' | 'medium' | 'large';
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  padding: 'medium',
});
</script>

<template>
  <div :class="['card', `card-${variant}`, `card-${padding}`]">
    <slot></slot>
  </div>
</template>

<style scoped>
.card {
  background: var(--color-bg-secondary);
  border-radius: var(--radius-2xl);
  border: var(--border-width) solid var(--color-border);
  transition: all var(--transition-base);
}

.card:hover {
  box-shadow: var(--shadow-md);
}

.card-default {
  border-left: var(--border-width-thick) solid var(--color-accent);
}

.card-success {
  border-left: var(--border-width-thick) solid var(--color-success);
  background: var(--color-success-bg);
}

.card-warning {
  border-left: var(--border-width-thick) solid var(--color-warning);
  background: var(--color-warning-bg);
}

.card-danger {
  border-left: var(--border-width-thick) solid var(--color-danger);
  background: var(--color-danger-bg);
}

.card-info {
  border-left: var(--border-width-thick) solid var(--color-info);
  background: var(--color-info-bg);
}

.card-small {
  padding: var(--spacing-lg);
}

.card-medium {
  padding: var(--spacing-2xl);
}

.card-large {
  padding: var(--spacing-3xl);
}
</style>
