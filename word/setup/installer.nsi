; Installer for the current user; needs no administrator.
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!define NAME "Berumus"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Berumus"
Name "${NAME}"
OutFile "..\dist\Berumus-Word-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Berumus"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
VIProductVersion 1.10.0.0
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey FileDescription "${NAME} setup"
VIAddVersionKey FileVersion 1.10.0
VIAddVersionKey LegalCopyright "(c) 2026 Achmad Syahrul Choir, MIT licence"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_WELCOMEPAGE_TEXT "$(Welcome)"
!define MUI_FINISHPAGE_TEXT "$(Finish)"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Berumus.exe"
!define MUI_FINISHPAGE_RUN_TEXT "$(RunWord)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
!insertmacro MUI_LANGUAGE Indonesian

LangString Welcome ${LANG_ENGLISH} "This adds the Berumus tab, with an equation editor, to Word 2019 and Microsoft 365 for your Windows account. No administrator rights are needed.$\r$\n$\r$\nClose Word first. If an earlier version of Berumus is installed, Windows may ask whether to delete its certificate for $\"localhost$\". Choose Yes: it is no longer needed."
LangString Welcome ${LANG_INDONESIAN} "Program ini menambahkan tab Berumus, dengan editor persamaan, ke Word 2019 dan Microsoft 365 untuk akun Windows Anda. Hak administrator tidak diperlukan.$\r$\n$\r$\nTutup Word lebih dahulu. Jika Berumus versi lama terpasang, Windows mungkin bertanya apakah sertifikat $\"localhost$\" miliknya boleh dihapus. Pilih Yes/Ya, karena sudah tidak diperlukan."
LangString Finish ${LANG_ENGLISH} "Open Word and choose the Berumus tab, beside Insert."
LangString Finish ${LANG_INDONESIAN} "Buka Word dan pilih tab Berumus, di sebelah Insert (Sisipkan)."
LangString RunWord ${LANG_ENGLISH} "Open Word now"
LangString RunWord ${LANG_INDONESIAN} "Buka Word sekarang"
LangString Main ${LANG_ENGLISH} "Equation editor"
LangString Main ${LANG_INDONESIAN} "Editor persamaan"
LangString Reader ${LANG_ENGLISH} "Formula from picture"
LangString Reader ${LANG_INDONESIAN} "Rumus dari gambar"
LangString Fonts ${LANG_ENGLISH} "Maths fonts (LaTeX, Times, Palatino, Century, Bookman)"
LangString Fonts ${LANG_INDONESIAN} "Huruf matematika (LaTeX, Times, Palatino, Century, Bookman)"
LangString Runtime ${LANG_ENGLISH} "Berumus is installed, but its editor needs the free Microsoft Edge WebView2 Runtime. Open Microsoft's download page?"
LangString Runtime ${LANG_INDONESIAN} "Berumus sudah terpasang, tetapi editornya membutuhkan Microsoft Edge WebView2 Runtime yang gratis. Buka halaman unduhan Microsoft?"
LangString Failed ${LANG_ENGLISH} "The registration failed. Details are in error.log in the installation folder."
LangString Failed ${LANG_INDONESIAN} "Pendaftaran gagal. Rinciannya ada di error.log di folder pemasangan."

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

!macro REPLACE folder
  ${If} ${FileExists} "$LOCALAPPDATA\Programs\${folder}\Uninstall.exe"
    ExecWait '"$LOCALAPPDATA\Programs\${folder}\Uninstall.exe" /S _?=$LOCALAPPDATA\Programs\${folder}'
    ${For} $1 1 10 ; Windows may hold on to a program that has just ended, above all on ARM
      ClearErrors
      Delete "$LOCALAPPDATA\Programs\${folder}\Uninstall.exe"
      ${IfNot} ${Errors}
        ${Break}
      ${EndIf}
      Sleep 500
    ${Next}
    RMDir "$LOCALAPPDATA\Programs\${folder}"
  ${EndIf}
!macroend

Section "$(Main)" SecMain
  SectionIn RO
  ; Word closed, also one in the background, and the right Windows account?  Berumus.exe asks (register/Activation.cs).
  ${IfNot} ${Silent}
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "..\register\bin\Release\net48\Berumus.exe"
    File "..\register\bin\Release\net48\Berumus.exe.config"
    ExecWait '"$PLUGINSDIR\Berumus.exe" /ready 5' $0
    ${If} $0 = 1
      Abort
    ${EndIf}
  ${EndIf}
  ; Up to 1.1.0 this program was called Equations for Word, up to 1.4.1 FormulaInk.
  ; Settings and favourites move along, before the old uninstaller deletes them.
  ReadRegStr $0 HKCU "Software\FormulaInk" "Language"
  ${If} $0 != ""
    WriteRegStr HKCU "Software\Berumus" "Language" $0
  ${EndIf}
  DeleteRegKey HKCU "Software\FormulaInk"
  ${If} ${FileExists} "$LOCALAPPDATA\Programs\FormulaInk\FormulaInk.exe"
    nsExec::Exec 'taskkill /F /IM FormulaInk.exe' ; up to 1.3.0 it kept running
    Pop $0
  ${EndIf}
  ${If} ${FileExists} "$LOCALAPPDATA\FormulaInk\*.*"
  ${AndIfNot} ${FileExists} "$LOCALAPPDATA\Berumus\*.*"
    ${For} $1 1 10 ; the browser engine may need a moment to end after Word is closed
      ClearErrors
      Rename "$LOCALAPPDATA\FormulaInk" "$LOCALAPPDATA\Berumus"
      ${IfNot} ${Errors}
        ${Break}
      ${EndIf}
      Sleep 500
    ${Next}
  ${EndIf}
  !insertmacro REPLACE "EquationsForWord"
  !insertmacro REPLACE "FormulaInk"
  SetOutPath "$INSTDIR"
  File "..\register\bin\Release\net48\Berumus.exe"
  File "..\register\bin\Release\net48\Berumus.exe.config"
  File "..\addin\bin\Release\net48\Berumus.AddIn.dll"
  File "..\addin\bin\Release\net48\Microsoft.Web.WebView2.Core.dll"
  File "..\addin\bin\Release\net48\Microsoft.Web.WebView2.WinForms.dll"
  File /oname=WebView2-LICENSE.txt "..\addin\WebView2-LICENSE.txt"
  SetOutPath "$INSTDIR\runtimes"
  File /r "..\addin\bin\Release\net48\runtimes\*.*"
  SetOutPath "$INSTDIR"
  Delete "$INSTDIR\manifest.xml"
  File icon.ico
  File /oname=LICENSE.txt "..\..\LICENSE"
  File "..\THIRD-PARTY.txt"
  SetOutPath "$INSTDIR\licences"
  File "..\licences\*.txt"
  SetOutPath "$INSTDIR"
  File "..\fonts\OFL-STIX.txt"
  File "..\fonts\README-Latin-Modern-Math.txt"
  File "..\fonts\GUST-FONT-LICENSE.txt"
  RMDir /r "$INSTDIR\web"
  SetOutPath "$INSTDIR\web"
  File /r /x ocr "..\web\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "1.10.0"
  WriteRegStr HKCU "${KEY}" Publisher "Achmad Syahrul Choir"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
  Delete "$SMPROGRAMS\${NAME}.url"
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
  ExecWait '"$INSTDIR\Berumus.exe" /install' $0
  ${If} $0 = 3
    MessageBox MB_YESNO|MB_ICONINFORMATION "$(Runtime)" /SD IDNO IDNO done
    ExecShell open "https://go.microsoft.com/fwlink/p/?LinkId=2124703"
  ${ElseIf} $0 <> 0
    MessageBox MB_OK|MB_ICONSTOP "$(Failed)" /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  done:
SectionEnd

Section Uninstall
  ExecWait '"$INSTDIR\Berumus.exe" /uninstall'
  Sleep 500
  RMDir /r "$INSTDIR\web"
  Delete "$INSTDIR\Berumus.exe"
  Delete "$INSTDIR\Berumus.exe.config"
  Delete "$INSTDIR\Berumus.AddIn.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2-LICENSE.txt"
  RMDir /r "$INSTDIR\runtimes"
  RMDir /r "$LOCALAPPDATA\Berumus"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  RMDir /r "$INSTDIR\licences"
  Delete "$INSTDIR\OFL-STIX.txt"
  Delete "$INSTDIR\README-Latin-Modern-Math.txt"
  Delete "$INSTDIR\GUST-FONT-LICENSE.txt"
  Delete "$INSTDIR\error.log"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NAME}.url"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\Berumus"
SectionEnd
