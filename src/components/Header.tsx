import {useState} from 'react';
import {Menu, X} from 'lucide-react';
import {RESTAURANT_INFO} from '../data/menuData';
import {ResilientImage} from './ResilientImage';

interface HeaderProps {
  selectedCount: number;
  showSpecialsLink?: boolean;
  showMenuLinks?: boolean;
  onOrderClick: () => void;
}

const NAV_LINKS = [
  {href: '#cardapio', label: 'Cardápio'},
  {href: '#especiais', label: 'Especial da Semana'},
  {href: '#pedido', label: 'Entrega'},
  {href: '#localizacao', label: 'Localização'},
];

export function Header({
  selectedCount,
  showSpecialsLink = true,
  showMenuLinks = true,
  onOrderClick,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleLinks = NAV_LINKS.filter((link) => {
    if (!showMenuLinks && (link.href === '#cardapio' || link.href === '#pedido')) {
      return false;
    }
    if (!showSpecialsLink && link.href === '#especiais') {
      return false;
    }
    return true;
  });

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#2E1612]/25 bg-[#F7EED8]">
      <div className="mx-auto flex min-h-18 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#inicio"
          aria-label={`${RESTAURANT_INFO.name} — voltar ao início`}
          className="inline-flex min-w-0 shrink-0 items-center py-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B42323]"
        >
          <ResilientImage
            src={RESTAURANT_INFO.logoImage}
            alt={RESTAURANT_INFO.name}
            title={RESTAURANT_INFO.name}
            className="h-[63px] w-auto max-w-[236px] object-contain object-left sm:h-[74px] sm:max-w-[285px]"
          />
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-[16.5px] font-semibold text-[#4A2B24]"
        >
          {visibleLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#2E1612] hover:underline hover:decoration-[#B42323] hover:decoration-2 hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B42323]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {showMenuLinks && (
            <button
              type="button"
              onClick={onOrderClick}
              className="hidden sm:inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-5 py-2 text-[15.5px] sm:text-base font-semibold text-white tabular-nums transition-colors duration-150 hover:bg-[#8F1A1A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
            >
              {selectedCount > 0 ? `Pedir no WhatsApp (${selectedCount})` : 'Pedir no WhatsApp'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border-2 border-[#2E1612]/40 text-[#2E1612] md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t-2 border-[#2E1612]/20 bg-[#F7EED8] px-4 py-4 md:hidden">
          <nav aria-label="Navegação mobile" className="flex flex-col gap-3">
            {visibleLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={handleNavClick}
                className="flex min-h-[46px] items-center text-[19px] font-semibold text-[#2E1612] hover:text-[#B42323]"
              >
                {link.label}
              </a>
            ))}
            {showMenuLinks && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOrderClick();
                }}
                className="mt-1 flex min-h-[48px] w-full items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-5 py-2.5 text-[17px] font-semibold text-white tabular-nums hover:bg-[#8F1A1A] cursor-pointer"
              >
                {selectedCount > 0 ? `Pedir no WhatsApp (${selectedCount})` : 'Pedir no WhatsApp'}
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
