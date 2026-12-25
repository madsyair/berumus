; Installer for the current user; needs no administrator.
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!define NAME "FormulaInk"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FormulaInk"
Name "${NAME}"
OutFile "..\dist\FormulaInk-Word-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\FormulaInk"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
VIProductVersion 1.3.0.0
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey FileDescription "${NAME} setup"
VIAddVersionKey FileVersion 1.3.0
VIAddVersionKey LegalCopyright "MIT licence"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_WELCOMEPAGE_TEXT "$(Welcome)"
!define MUI_FINISHPAGE_TEXT "$(Finish)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
!insertmacro MUI_LANGUAGE Indonesian

LangString Welcome ${LANG_ENGLISH} "This adds an equation editor to Word 2019 and Microsoft 365 for your Windows account. No administrator rights are needed.$\r$\n$\r$\nClose Word first. During the installation Windows asks whether to install a certificate for $\"localhost$\". Choose Yes: Word only loads add-ins over a secure connection, and this certificate is valid for this computer only."
LangString Welcome ${LANG_INDONESIAN} "Program ini menambahkan editor persamaan ke Word 2019 dan Microsoft 365 untuk akun Windows Anda. Hak administrator tidak diperlukan.$\r$\n$\r$\nTutup Word lebih dahulu. Saat pemasangan, Windows menanyakan pemasangan sertifikat untuk $\"localhost$\". Pilih Yes/Ya: Word hanya memuat add-in lewat sambungan aman, dan sertifikat ini hanya berlaku di komputer ini."
LangString Finish ${LANG_ENGLISH} "Open Word and look for the FormulaInk group on the Insert tab. If it is not there, choose Home, Add-ins, More Add-ins, Developer Add-ins."
LangString Finish ${LANG_INDONESIAN} "Buka Word dan cari grup FormulaInk di tab Insert (Sisipkan). Jika belum ada, pilih Home, Add-ins, More Add-ins, Developer Add-ins."
LangString Main ${LANG_ENGLISH} "Equation editor"
LangString Main ${LANG_INDONESIAN} "Editor persamaan"
LangString Reader ${LANG_ENGLISH} "Formula from picture"
LangString Reader ${LANG_INDONESIAN} "Rumus dari gambar"
LangString Fonts ${LANG_ENGLISH} "Maths fonts (LaTeX, Times, Palatino, Century, Bookman)"
LangString Fonts ${LANG_INDONESIAN} "Huruf matematika (LaTeX, Times, Palatino, Century, Bookman)"
LangString Refused ${LANG_ENGLISH} "The certificate was not accepted, so Word cannot load the add-in. Try again and choose Yes?"
LangString Refused ${LANG_INDONESIAN} "Sertifikat tidak diterima, sehingga Word tidak bisa memuat add-in. Coba lagi dan pilih Yes/Ya?"
LangString Failed ${LANG_ENGLISH} "The registration failed. Details are in error.log in the installation folder."
LangString Failed ${LANG_INDONESIAN} "Pendaftaran gagal. Rinciannya ada di error.log di folder pemasangan."
LangString OpenWord ${LANG_ENGLISH} "Word is still open. Close it, then choose OK."
LangString OpenWord ${LANG_INDONESIAN} "Word masih terbuka. Tutup dahulu, lalu pilih OK."

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section "$(Main)" SecMain
  SectionIn RO
  check:
  FindWindow $0 "OpusApp"
  ${If} $0 <> 0
    MessageBox MB_OKCANCEL|MB_ICONINFORMATION "$(OpenWord)" /SD IDCANCEL IDOK check
  ${EndIf}
  ; an earlier version may be running
  ${If} ${FileExists} "$INSTDIR\FormulaInk.exe"
    nsExec::Exec 'taskkill /F /IM FormulaInk.exe'
    Pop $0
    Sleep 500
  ${EndIf}
  ; up to 1.1.0 this program was called Equations for Word
  !define OLD "$LOCALAPPDATA\Programs\EquationsForWord"
  ${If} ${FileExists} "${OLD}\Uninstall.exe"
    ExecWait '"${OLD}\Uninstall.exe" /S _?=${OLD}'
    Delete "${OLD}\Uninstall.exe"
    RMDir "${OLD}"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File "..\server\bin\Release\net48\FormulaInk.exe"
  File "..\server\bin\Release\net48\FormulaInk.exe.config"
  File manifest.xml
  File icon.ico
  File "..\THIRD-PARTY.txt"
  File "..\fonts\OFL-STIX.txt"
  File "..\fonts\README-Latin-Modern-Math.txt"
  File "..\fonts\GUST-FONT-LICENSE.txt"
  SetOutPath "$INSTDIR\web"
  File /r /x ocr "..\web\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "1.3.0"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
  WriteINIStr "$SMPROGRAMS\${NAME}.url" InternetShortcut URL "https://localhost:44731/"
  WriteINIStr "$SMPROGRAMS\${NAME}.url" InternetShortcut IconFile "$INSTDIR\icon.ico"
  WriteINIStr "$SMPROGRAMS\${NAME}.url" InternetShortcut IconIndex 0
SectionEnd

Section "$(Reader)" SecReader
  SetOutPath "$INSTDIR\web\lib\ocr"
  File "..\web\lib\ocr\*.*"
SectionEnd

!macro FONT file name type
  ${IfNot} ${FileExists} "$LOCALAPPDATA\Microsoft\Windows\Fonts\${file}"
    SetOutPath "$LOCALAPPDATA\Microsoft\Windows\Fonts"
    File "..\fonts\${file}"
  ${EndIf}
  WriteRegStr HKCU "Software\Microsoft\Windows NT\CurrentVersion\Fonts" "${name} (${type})" "$LOCALAPPDATA\Microsoft\Windows\Fonts\${file}"
  System::Call 'gdi32::AddFontResourceW(w "$LOCALAPPDATA\Microsoft\Windows\Fonts\${file}")'
!macroend
Section "$(Fonts)" SecFonts
  !insertmacro FONT "latinmodern-math.otf" "Latin Modern Math" "TrueType"
  !insertmacro FONT "STIX2Math.otf" "STIX Two Math" "TrueType"
  !insertmacro FONT "texgyretermes-math.otf" "TeX Gyre Termes Math" "TrueType"
  !insertmacro FONT "texgyrepagella-math.otf" "TeX Gyre Pagella Math" "TrueType"
  !insertmacro FONT "texgyreschola-math.otf" "TeX Gyre Schola Math" "TrueType"
  !insertmacro FONT "texgyrebonum-math.otf" "TeX Gyre Bonum Math" "TrueType"
  SendMessage ${HWND_BROADCAST} ${WM_FONTCHANGE} 0 0 /TIMEOUT=2000
SectionEnd

Section -Register
  SetOutPath "$INSTDIR"
  again:
  ExecWait '"$INSTDIR\FormulaInk.exe" /install' $0
  ${If} $0 = 2
    MessageBox MB_YESNO|MB_ICONEXCLAMATION "$(Refused)" /SD IDNO IDYES again
    Abort
  ${ElseIf} $0 <> 0
    MessageBox MB_OK|MB_ICONSTOP "$(Failed)" /SD IDOK
    Abort
  ${EndIf}
SectionEnd

Section Uninstall
  ExecWait '"$INSTDIR\FormulaInk.exe" /uninstall'
  Sleep 500
  RMDir /r "$INSTDIR\web"
  Delete "$INSTDIR\FormulaInk.exe"
  Delete "$INSTDIR\FormulaInk.exe.config"
  Delete "$INSTDIR\manifest.xml"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  Delete "$INSTDIR\OFL-STIX.txt"
  Delete "$INSTDIR\README-Latin-Modern-Math.txt"
  Delete "$INSTDIR\GUST-FONT-LICENSE.txt"
  Delete "$INSTDIR\error.log"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NAME}.url"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
