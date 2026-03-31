<script lang="ts" setup>
interface Props {
  modelValue: boolean;
  disabled?: boolean;
  size?: 'small' | 'medium';
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  size: 'medium',
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  change: [value: boolean];
}>();

const handleChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const value = target.checked;
  emit('update:modelValue', value);
  emit('change', value);
};
</script>

<template>
  <label :class="['switch', `switch-${size}`, { 'switch-disabled': disabled }]">
    <input
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="handleChange"
    />
    <span class="slider"></span>
  </label>
</template>

<style scoped>
.switch {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  cursor: pointer;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--color-bg-tertiary);
  transition: var(--transition-base);
  border-radius: var(--radius-full);
}

.slider:before {
  position: absolute;
  content: '';
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: var(--color-white);
  transition: var(--transition-base);
  border-radius: 50%;
  box-shadow: var(--shadow-xs);
}

input:checked + .slider {
  background-color: var(--color-accent);
}

input:checked + .slider:before {
  transform: translateX(20px);
}

.switch-medium {
  width: 44px;
  height: 24px;
}

.switch-small {
  width: 36px;
  height: 20px;
}

.switch-small .slider:before {
  height: 14px;
  width: 14px;
  left: 3px;
  bottom: 3px;
}

.switch-small input:checked + .slider:before {
  transform: translateX(16px);
}

.switch-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-disabled input:checked + .slider {
  background-color: var(--color-bg-tertiary);
}
</style>
