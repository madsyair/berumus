; Installer for the current user; needs no administrator.  Made by build_windows.sh.
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!include x64.nsh
!define TITLE "${NAME} for LibreOffice"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${NAME}-LibreOffice"
!define ID "org.mtmath.libreoffice"
Name "${TITLE}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}-LibreOffice"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion ${VERSION}.0
VIAddVersionKey ProductName "${TITLE}"
VIAddVersionKey FileDescription "${TITLE} setup"
VIAddVersionKey FileVersion ${VERSION}
VIAddVersionKey LegalCopyright "(c) 2026 Achmad Syahrul Choir, MIT licence"
!define MUI_ICON ..\..\word\setup\icon.ico
!define MUI_UNICON ..\..\word\setup\icon.ico
!define MUI_WELCOMEPAGE_TEXT "$(Welcome)"
!define MUI_FINISHPAGE_TEXT "$(Finish)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
!insertmacro MUI_LANGUAGE Indonesian

LangString Welcome ${LANG_ENGLISH} "This adds an equation editor to LibreOffice Writer for your Windows account. No administrator rights are needed.$\r$\n$\r$\nLibreOffice 7.4 or later must be installed. Save your documents and close LibreOffice first."
LangString Welcome ${LANG_INDONESIAN} "Program ini menambahkan editor persamaan ke LibreOffice Writer untuk akun Windows Anda. Hak administrator tidak diperlukan.$\r$\n$\r$\nLibreOffice 7.4 atau yang lebih baru harus sudah terpasang. Simpan dokumen Anda dan tutup LibreOffice lebih dahulu."
LangString Finish ${LANG_ENGLISH} "Open LibreOffice Writer. The ${NAME} menu is in the menu bar."
LangString Finish ${LANG_INDONESIAN} "Buka LibreOffice Writer. Menu ${NAME} ada di bilah menu."
LangString Close ${LANG_ENGLISH} "LibreOffice is still open. Close all its windows, then choose OK."
LangString Close ${LANG_INDONESIAN} "LibreOffice masih terbuka. Tutup semua jendelanya, lalu pilih OK."
LangString Find ${LANG_ENGLISH} "LibreOffice was not found in the usual places. If it is installed, choose OK and point to its file soffice.exe (in the folder program). Otherwise choose Cancel and install LibreOffice first."
LangString Find ${LANG_INDONESIAN} "LibreOffice tidak ditemukan di tempat yang biasa. Jika sudah terpasang, pilih OK lalu tunjukkan berkas soffice.exe (di folder program). Jika belum, pilih Batal dan pasang LibreOffice lebih dahulu."
LangString Failed ${LANG_ENGLISH} "LibreOffice did not accept the extension. Close LibreOffice, also its icon near the clock, and try again."
LangString Failed ${LANG_INDONESIAN} "LibreOffice tidak menerima ekstensinya. Tutup LibreOffice, termasuk ikonnya di dekat jam, lalu coba lagi."
LangString Adding ${LANG_ENGLISH} "Adding the extension to LibreOffice. This can take a minute…"
LangString Adding ${LANG_INDONESIAN} "Menambahkan ekstensi ke LibreOffice. Ini bisa memakan waktu satu menit…"

Var Program     ; LibreOffice's folder with unopkg.com

!macro CLOSED un
Function ${un}WaitUntilClosed
  check:
  FindWindow $0 "SALFRAME"
  ${If} $0 <> 0
    MessageBox MB_OKCANCEL|MB_ICONINFORMATION "$(Close)" /SD IDCANCEL IDOK check
    Abort
  ${EndIf}
FunctionEnd
!macroend
!insertmacro CLOSED ""
!insertmacro CLOSED "un."

!macro TRY path
  ${If} $Program == ""
  ${AndIf} "${path}" != ""
  ${AndIf} ${FileExists} "${path}\unopkg.com"
    StrCpy $Program "${path}"
  ${EndIf}
!macroend

!macro LOOK root view
  SetRegView ${view}
  ReadRegStr $0 ${root} "SOFTWARE\LibreOffice\UNO\InstallPath" ""
  !insertmacro TRY "$0"
!macroend

Function FindLibreOffice
  StrCpy $Program ""
  ${If} ${RunningX64}
    !insertmacro LOOK HKCU 64
    !insertmacro LOOK HKLM 64
  ${EndIf}
  !insertmacro LOOK HKCU 32
  !insertmacro LOOK HKLM 32
  SetRegView default
  !insertmacro TRY "$PROGRAMFILES64\LibreOffice\program"
  !insertmacro TRY "$PROGRAMFILES32\LibreOffice\program"
  ${If} $Program == ""
    MessageBox MB_OKCANCEL|MB_ICONQUESTION "$(Find)" /SD IDCANCEL IDOK ask
    Abort
    ask:
    nsDialogs::SelectFileDialog open "$PROGRAMFILES64\soffice.exe" "soffice.exe|soffice.exe"
    Pop $0
    ${If} $0 == ""
      Abort
    ${EndIf}
    GetFullPathName $0 "$0\.."
    !insertmacro TRY "$0"
    ${If} $Program == ""
      Abort
    ${EndIf}
  ${EndIf}
FunctionEnd

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section
  Call FindLibreOffice
  Call WaitUntilClosed
  SetOutPath "$INSTDIR"
  File "/oname=${NAME}.oxt" "${OXT}"
  File ..\..\word\setup\icon.ico
  DetailPrint "$(Adding)"
  again:
  nsExec::ExecToStack '"$Program\unopkg.com" add --force --suppress-license "$INSTDIR\${NAME}.oxt"'
  Pop $0
  Pop $1
  DetailPrint "$1"
  ${If} $0 != 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(Failed)$\r$\n$\r$\n$1" /SD IDCANCEL IDRETRY again
    Delete "$INSTDIR\${NAME}.oxt"
    Delete "$INSTDIR\icon.ico"
    SetOutPath "$TEMP"
    RMDir "$INSTDIR"
    SetErrorLevel 2
    Abort
  ${EndIf}
  ; Up to 0.5.2 this was called FormulaInk.  LibreOffice has replaced that extension by now (they share their id);
  ; its uninstaller would remove this one and the picture reader, so its files are deleted here.
  !define OLD "$LOCALAPPDATA\Programs\FormulaInk-LibreOffice"
  Delete "${OLD}\FormulaInk.oxt"
  Delete "${OLD}\icon.ico"
  Delete "${OLD}\Uninstall.exe"
  RMDir "${OLD}"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FormulaInk-LibreOffice"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "${TITLE}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEY}" Publisher "Achmad Syahrul Choir"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" LibreOffice "$Program"
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
SectionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
FunctionEnd

Section Uninstall
  Call un.WaitUntilClosed
  ReadRegStr $Program HKCU "${KEY}" LibreOffice
  ${If} ${FileExists} "$Program\unopkg.com"
    nsExec::ExecToStack '"$Program\unopkg.com" remove ${ID}'
    Pop $0
    Pop $1
    DetailPrint "$1"
  ${EndIf}
  ; the picture reader, if it was downloaded
  RMDir /r "$LOCALAPPDATA\mtmath"
  Delete "$INSTDIR\${NAME}.oxt"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
