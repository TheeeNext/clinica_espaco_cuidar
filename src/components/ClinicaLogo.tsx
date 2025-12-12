import * as React from 'react';
import logo from '../assets/logo_clinica.png';

interface ClinicaLogoProps {
  size?: number;
  className?: string;
}

export function ClinicaLogo({ size = 80, className = '' }: ClinicaLogoProps) {
  return (
    <img
      src={logo}
      width={size}
      height={size}
      alt="Logo da Clínica"
      className={className}
      style={{ objectFit: 'contain' }}
    />
  );
}
