import React, { forwardRef } from 'react';
import { RefreshCw } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'blue-subtle'
  | 'success-subtle'
  | 'success'
  | 'danger-subtle'
  | 'danger'
  | 'warning-subtle'
  | 'ghost'
  | 'pagination-active'
  | 'pagination-inactive';

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon-xs' | 'icon-sm' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  rounded?: 'full' | '2xl' | 'xl' | 'lg' | 'md';
  loading?: boolean;
  loadingText?: string;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] text-white shadow-md shadow-blue-500/25 border border-transparent',
  secondary:
    'bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 border border-slate-200 shadow-2xs',
  outline:
    'bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs',
  'blue-subtle':
    'bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-[#007AFF] border border-blue-200/80',
  'success-subtle':
    'bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-700 border border-emerald-200/80',
  success:
    'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-md shadow-emerald-500/25 border border-transparent',
  'danger-subtle':
    'bg-red-50 hover:bg-red-100 active:bg-red-200 text-red-600 border border-red-200/80',
  danger:
    'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-md shadow-red-500/25 border border-transparent',
  'warning-subtle':
    'bg-amber-50 hover:bg-amber-100 active:bg-amber-200 text-amber-700 border border-amber-200/80',
  ghost:
    'bg-transparent hover:bg-slate-100 active:bg-slate-200 text-slate-600 border border-transparent',
  'pagination-active':
    'bg-[#007AFF] text-white shadow-sm shadow-blue-500/25 border border-[#007AFF]',
  'pagination-inactive':
    'bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-700 border border-slate-200',
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'px-3 py-1.5 text-[11px] gap-1.5 font-bold',
  sm: 'px-3.5 py-1.5 text-xs gap-1.5 font-bold',
  md: 'px-4 py-2.5 text-xs font-bold gap-1.5',
  lg: 'px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-bold gap-2',
  'icon-xs': 'w-6 h-6 p-0 text-xs flex items-center justify-center shrink-0',
  'icon-sm': 'w-7 h-7 p-0 text-xs flex items-center justify-center shrink-0',
  icon: 'w-8 h-8 p-0 text-xs font-bold flex items-center justify-center shrink-0',
};

const roundedStyles: Record<string, string> = {
  full: 'rounded-full',
  '2xl': 'rounded-2xl',
  xl: 'rounded-xl',
  lg: 'rounded-lg',
  md: 'rounded-md',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'secondary',
      size = 'md',
      rounded = 'full',
      loading = false,
      loadingText,
      icon,
      iconPosition = 'left',
      disabled,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isIconOnly = size === 'icon' || size === 'icon-sm' || size === 'icon-xs';
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`
          inline-flex items-center justify-center
          transition-all duration-150 select-none whitespace-nowrap
          cursor-pointer active:scale-[0.98]
          disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100
          ${variantStyles[variant]}
          ${sizeStyles[size]}
          ${roundedStyles[rounded]}
          ${className}
        `.trim()}
        {...props}
      >
        {loading ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            {loadingText && <span>{loadingText}</span>}
          </>
        ) : (
          <>
            {icon && iconPosition === 'left' && (
              <span className="shrink-0 flex items-center">{icon}</span>
            )}
            {children && <span>{children}</span>}
            {icon && iconPosition === 'right' && (
              <span className="shrink-0 flex items-center">{icon}</span>
            )}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
