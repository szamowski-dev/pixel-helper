# Instrukcje repo: pixel-helper

Zasady współpracy, modeli, MCP, Ponytail, commitów i artefaktów dziedzicz z globalnego `~/.claude/CLAUDE.md`. Ten plik doprecyzowuje pracę z aplikacją Apple.

## Kontekst repo

- Projekt: `Pixel Helper.xcodeproj`. Obecnie deklaruje targety `Pixel Helper (macOS)` i `Pixel Helper Extension (macOS)` oraz współdzielony scheme `Pixel Helper (macOS)`.
- Katalogi iOS nie potwierdzają obecności aktywnego targetu iOS. Sprawdź projekt przed planowaniem checków; nie dodawaj targetów jako niezamówionego porządku.
- Przy zmianie rozszerzenia sprawdzaj właściwą ścieżkę host + Safari extension. Sam build hosta nie potwierdza aktywacji ani działania rozszerzenia w Safari.
- MemPalace: wing `pixel_helper`, konfiguracja `mempalace.yaml`.

## Wspólny produkt i kanały dystrybucji

- Mac App Store, iOS App Store, Setapp i Direct mają maksymalnie współdzielony kod i funkcje. Różnice wynikają z kanału, płatności, entitlementów, sandboxa, aktualizacji, podpisywania lub polityk platform; nie z wygody implementacji.
- Nie ograniczaj funkcji jednego kanału bez decyzji użytkownika. Modele domenowe i format danych trwałych muszą pozostać wspólne; dane nie wymagają interpretacji zależnej od targetu.
- Warunki kompilacji umieszczaj na granicach integracji, nie w widokach, view modelach i głównym przetwarzaniu. UI pyta o dostępność możliwości aplikacji.
- Osobno przeglądaj entitlementy i `Info.plist` każdego targetu. Pilnuj bundle ID, identyfikatorów/portów oraz możliwości równoległej instalacji. Nie zmieniaj już opublikowanego ID jako „porządku”.
- Wspólne pliki przypisuj do właściwych targetów, dystrybucyjne do konkretnego kanału. Workflow użytkownika ma być podobny we wszystkich kanałach.
- Zmiana UI iPhone na poziomie V1: pokaż efekt na jednym urządzeniu/preview. Nie buduj macOS, Setapp ani Direct tylko dlatego, że plik jest współdzielony. Sprawdź statycznie zgodność zmiany z pozostałymi użytkownikami pliku; przy ryzyku kompilacji wskaż dodatkowy potrzebny check.
- Mała zmiana nie oznacza pełnej gotowości wszystkich kanałów. Otwarty check pozostałych targetów przenieś do jawnej bramki integracji przed merge/release, bez blokowania pierwszego odbioru UI. Obowiązkowych bramek repo nie pomijaj.
- Zmiany synchronizacji, danych, migracji, receiptów, updatera, podpisu, sandboxa i entitlementów wymagają V3 oraz uzgodnionej macierzy dotkniętych kanałów. Nie uznawaj buildu Direct za dowód zgodności z MAS.
- W weryfikacji kanałów używaj oddzielnego DerivedData per target we własnym katalogu artefaktów. Reużywaj je do kolejnych prób tego samego etapu. Pierwszy start, aktualizację i równoległą instalację sprawdzaj przy zmianach, które mogą wpłynąć na te scenariusze, i w przygotowaniu release'u.
- Przed oddaniem etapu podaj sprawdzone i niesprawdzone kanały oraz ryzyka. Symulator/build nie dowodzą poprawności urządzenia fizycznego, TestFlight, purchase/restore, APNs ani stanu dostawcy.
