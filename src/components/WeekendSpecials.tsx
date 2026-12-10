import {ArrowRight, CalendarDays, Check} from 'lucide-react';
import {
  WEEK_DAYS,
  getActiveDaySpecialItems,
  type TodaySpecialProtein,
  type WeekDayKey,
  type WeeklySpecialsSchedule,
} from '../data/menuData';
import {CactusIcon} from './CaatingaLogoMark';

interface WeekendSpecialsProps {
  weeklySpecials: WeeklySpecialsSchedule;
  todayDayKey: WeekDayKey;
  todaySpecials: TodaySpecialProtein[];
  selectedItemIds: string[];
  isAdmin: boolean;
  onToggleSpecialItem: (proteinItemId: string) => void;
  onOpenAdminSpecials: () => void;
}

export function WeekendSpecials({
  weeklySpecials,
  todayDayKey,
  todaySpecials,
  selectedItemIds,
  isAdmin,
  onToggleSpecialItem,
  onOpenAdminSpecials,
}: WeekendSpecialsProps) {
  const daysToShow = WEEK_DAYS.filter(
    ({key}) => getActiveDaySpecialItems(weeklySpecials[key]).length > 0
  );

  if (daysToShow.length === 0 && !isAdmin) {
    return null;
  }

  return (
    <section id="especiais" className="border-t-2 border-[#2E1612]/20 bg-[#F2E7CC]/85 py-16 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-base sm:text-[1.0625rem] font-bold text-[#B42323]">
              <CactusIcon className="h-4 w-4 shrink-0" />
              <span>Especial da Semana</span>
            </p>
            <h2 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#2E1612] sm:text-[2.45rem] lg:text-[2.75rem] [text-wrap:balance]">
              Pratos especiais em dias selecionados
            </h2>
          </div>
          <div className="flex max-w-md flex-col items-start gap-3">
            <p className="text-[17.5px] sm:text-[19px] leading-[1.65] text-[#4A2B24]">
              Confira os dias da semana com pratos especiais confirmados no cardápio. Todos os especiais ativos do dia entram entre as opções de proteína para você escolher no seu pedido.
            </p>
          </div>
        </div>

        {daysToShow.length > 0 ? (
          <div
            className={`mt-10 grid gap-6 ${
              daysToShow.length === 1
                ? 'max-w-lg grid-cols-1'
                : daysToShow.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {daysToShow.map(({key, label}) => {
              const activeItems = getActiveDaySpecialItems(weeklySpecials[key]);
              const isToday = key === todayDayKey;
              const todayItems = isToday ? todaySpecials : [];
              const isSelectedToday =
                isToday &&
                todayItems.some((sp) => selectedItemIds.includes(sp.proteinItemId));

              return (
                <article
                  key={key}
                  className={`flex min-w-0 flex-col justify-between rounded-lg border-2 p-6 transition-colors duration-150 ${
                    isSelectedToday
                      ? 'border-[#B42323] bg-[#B42323]/[0.07] shadow-[4px_4px_0_#B42323]'
                      : isToday
                        ? 'border-[#B42323] bg-[#FAF4E4] shadow-[4px_4px_0_#2E1612]'
                        : 'border-[#2E1612]/75 bg-[#FAF4E4] shadow-[4px_4px_0_rgba(46,22,18,0.14)]'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[15.5px] sm:text-base font-bold text-[#B42323]">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </span>
                      {isToday && (
                        <span className="text-[#2E1612]">Hoje no cardápio</span>
                      )}
                    </div>

                    <div className="mt-3 space-y-4">
                      {activeItems.map((item) => (
                        <div
                          key={item.id}
                          className={
                            activeItems.length > 1
                              ? 'border-b border-[#2E1612]/12 pb-3.5 last:border-b-0 last:pb-0'
                              : undefined
                          }
                        >
                          <h3 className="flex items-start gap-2 font-display text-[1.5rem] sm:text-[1.7rem] font-extrabold leading-tight tracking-[-0.015em] text-[#2E1612]">
                            <CactusIcon className="mt-[4px] h-[20px] w-[20px] shrink-0" />
                            <span className="min-w-0">{item.name}</span>
                          </h3>
                          {item.description.trim() && (
                            <p className="mt-2 text-[16.5px] sm:text-[17px] leading-[1.62] text-[#4A2B24]">
                              {item.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 border-t border-[#2E1612]/20 pt-4">
                    {isToday && todayItems.length > 0 ? (
                      <div className="space-y-2.5">
                        {todayItems.map((sp) => {
                          const isItemSelected = selectedItemIds.includes(sp.proteinItemId);
                          return (
                            <button
                              key={sp.proteinItemId}
                              type="button"
                              onClick={() => onToggleSpecialItem(sp.proteinItemId)}
                              aria-pressed={isItemSelected}
                              className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-[#2E1612] px-4 py-2.5 text-[16px] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323] ${
                                isItemSelected
                                  ? 'bg-[#8F1A1A] font-bold text-white'
                                  : 'bg-[#B42323] font-semibold text-white hover:bg-[#8F1A1A]'
                              }`}
                            >
                              {isItemSelected ? (
                                <>
                                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span className="font-bold">
                                    Adicionado nas proteínas: {sp.name}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span>
                                    {todayItems.length > 1
                                      ? `Escolher ${sp.name} como proteína`
                                      : 'Escolher como proteína'}
                                  </span>
                                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                                </>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[16px] font-medium leading-relaxed text-[#4A2B24]">
                        Disponível na{' '}
                        <strong className="font-bold text-[#2E1612]">
                          {label.toLowerCase()}
                        </strong>
                        .
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-[#2E1612]/30 bg-[#FAF4E4] p-6 text-[17px] text-[#4A2B24]">
            <p>
              Nenhum prato especial preenchido no momento. Utilize o painel administrativo para adicionar um dia.
            </p>
            <button
              type="button"
              onClick={onOpenAdminSpecials}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-4 py-2 text-[15.5px] font-semibold text-white hover:bg-[#8F1A1A] cursor-pointer"
            >
              Configurar Especial da Semana
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
