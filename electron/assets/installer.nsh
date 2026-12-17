; ============================================
; Script NSIS personalizado para Pizarra Anguilla
; ============================================

!include "x64.nsh"
!include "LogicLib.nsh"

; Variables
Var /GLOBAL PreviousUninstallPath
Var /GLOBAL IsUpgrade

; Página personalizada de bienvenida
!define MUI_WELCOMEFINISHPAGE_BITMAP "assets/installer-welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "assets/installer-welcome.bmp"

; ============================================
; FUNCIONES PERSONALIZADAS
; ============================================

Function .onInit
  ; Verificar si ya está instalado (para actualizaciones)
  ReadRegStr $PreviousUninstallPath HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}" "UninstallString"
  StrCmp $PreviousUninstallPath "" NotInstalled

  ; Ya instalado - preguntar si actualizar
  MessageBox MB_YESNO|MB_ICONQUESTION \
    "Pizarra Anguilla ya está instalado.$\n$\n¿Desea actualizar la instalación existente?" \
    IDYES UpgradeInstall
  Abort

  UpgradeInstall:
  StrCpy $IsUpgrade "1"

  NotInstalled:
FunctionEnd

Function .onInstSuccess
  ; Crear acceso directo en Inicio automático (Startup)
  ${If} $IsUpgrade == "1"
    ; Es actualización - no tocar auto-inicio
  ${Else}
    ; Nueva instalación - configurar auto-inicio
    CreateShortCut "$SMSTARTUP\Pizarra Anguilla.lnk" "$INSTDIR\Pizarra Anguilla.exe" "" "$INSTDIR\assets\icon.ico" 0 SW_SHOWMINNOACTIVE
  ${EndIf}

  ; Ejecutar la app al finalizar (opcional)
  ${IfNot} $IsUpgrade == "1"
    MessageBox MB_YESNO|MB_ICONINFORMATION \
      "¡Instalación completada!$\n$\n¿Desea iniciar Pizarra Anguilla ahora?" \
      IDYES LaunchApp
    Return

    LaunchApp:
    Exec '"$INSTDIR\Pizarra Anguilla.exe"'
  ${EndIf}
FunctionEnd

; ============================================
; DESINSTALADOR PERSONALIZADO
; ============================================

Function un.onInit
  ; Verificar si la app está corriendo
  FindWindow $0 "Pizarra Anguilla"
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION \
      "Pizarra Anguilla está en ejecución.$\n$\nPor favor ciérrela antes de desinstalar (click derecho en el icono de la bandeja del sistema → Salir)."
    Abort
  ${EndIf}
FunctionEnd

Function un.onUninstSuccess
  ; Eliminar acceso directo de auto-inicio
  Delete "$SMSTARTUP\Pizarra Anguilla.lnk"

  ; Eliminar datos de usuario (opcional - comentar si quieres conservar)
  ; RMDir /r "$APPDATA\Pizarra Anguilla"
  ; RMDir /r "$LOCALAPPDATA\Pizarra Anguilla"
FunctionEnd

; ============================================
; PÁGINAS PERSONALIZADAS
; ============================================

; Página de licencia personalizada
!insertmacro MUI_PAGE_LICENSE "assets/license.txt"

; Página de directorio con validación
!insertmacro MUI_PAGE_DIRECTORY

; Página de componentes opcional
!insertmacro MUI_PAGE_COMPONENTS

; Página de instalación
!insertmacro MUI_PAGE_INSTFILES

; Página final
!insertmacro MUI_PAGE_FINISH

; ============================================
; CONFIGURACIÓN DE IDIOMA
; ============================================

!insertmacro MUI_LANGUAGE "Spanish"