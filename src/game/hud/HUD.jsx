import TopBar            from './TopBar.jsx';
import DebugOverlay      from './DebugOverlay.jsx';
import LeftPanel         from './LeftPanel.jsx';
import RightPanel        from './RightPanel.jsx';
import BottomBar         from './BottomBar.jsx';
import CharacterPanel    from './CharacterPanel.jsx';
import NotificationFeed  from './NotificationFeed.jsx';
import PopulationPanel   from './PopulationPanel.jsx';
import ResourcePanel     from './ResourcePanel.jsx';
import BuildPanel        from './BuildPanel.jsx';
import DivinePanel       from './DivinePanel.jsx';
import EconomyPanel      from './EconomyPanel.jsx';
import AnimalDefensePanel from './AnimalDefensePanel.jsx';

/**
 * HUD — full overlay over the canvas.
 *
 * @param {{
 *   hudState: object,
 *   showDebug: boolean,
 *   onSetSpeed: Function,
 *   onTogglePause: Function,
 *   onLocate: Function,
 *   onLocateResource: Function,
 *   onDismissAlert: Function,
 *   onClosePanel: Function,
 *   onDeselect: Function,
 *   onTogglePopulation: Function,
 *   onToggleResources: Function,
 *   onFocusVillager: Function,
 *   allVillagers: object[],
 *   onAssignJob?: Function,
 *   onUnassignJob?: Function,
 *   jobSystem?: object,
 * }} props
 */
export default function HUD({
  hudState,
  showDebug,
  onSetSpeed,
  onTogglePause,
  onLocate,
  onLocateResource,
  onDismissAlert,
  onClosePanel,
  onDeselect,
  onTogglePopulation,
  onToggleResources,
  onToggleEconomy,
  onEconomyAction,
  onToggleAnimals,
  onAnimalAction,
  onGetRecruitmentQuote,
  onFocusVillager,
  allVillagers = [],
  onAssignJob,
  onUnassignJob,
  jobSystem,
  construction,
  onToggleBuild,
  onSelectBuild,
  onRefreshConstruction,
  onManageWorker,
  onSetWorkplacePriority,
  onRotateBuild,
  productionSystem,
  availableTools = [],
  onEquipTool,
  onRepairTool,
  prophecySystem,
  onRemoveProphecyRecipient,
  onProphecyParameterChange,
  onProphecyDraftChange,
  onStartProphecyMapPick,
  onSendProphecy,
  onProphecyOrderAction,
  onLocateProphecyOrder,
  onTakeControl,
  onReturnToGodMode,
  onDivineUpgrade,
  onDivinePower,
  onManualActivity,
  divineSystem,
  divineCommands = [],
}) {
  const inspectChar = hudState.inspectTarget
    ? allVillagers.find(v => v.id === hudState.inspectTarget) ?? null
    : null;

  return (
    <div className="hud">
      <TopBar
        hudState={hudState}
        onSetSpeed={onSetSpeed}
        onTogglePause={onTogglePause}
        characterMode={hudState.characterMode}
        onReturnToGodMode={onReturnToGodMode}
        resources={hudState.resources ?? {}}
        onToggleResources={onToggleResources}
        onToggleEconomy={onToggleEconomy}
      />
      {showDebug && <DebugOverlay hudState={hudState} />}
      <LeftPanel
        onTogglePopulation={onTogglePopulation}
        showPopulation={hudState.showPopulationPanel}
        onToggleResources={onToggleResources}
        showResources={hudState.showResourcePanel}
        onToggleEconomy={onToggleEconomy}
        showEconomy={hudState.showEconomyPanel}
        onToggleBuild={onToggleBuild}
        showBuild={hudState.showBuildPanel}
        onToggleAnimals={onToggleAnimals}
        showAnimals={hudState.showAnimalDefensePanel}
      />
      <RightPanel
        system={prophecySystem}
        recipients={hudState.prophecyRecipients ?? []}
        villagers={allVillagers}
        orders={hudState.prophecyOrders ?? []}
        parameters={hudState.prophecyParameters ?? {}}
        pickMode={hudState.prophecyPickMode}
        workplaces={hudState.constructedBuildings ?? []}
        storageBuildings={hudState.storageBuildings ?? []}
        onRemoveRecipient={onRemoveProphecyRecipient}
        onParameterChange={onProphecyParameterChange}
        onDraftChange={onProphecyDraftChange}
        onStartMapPick={onStartProphecyMapPick}
        onSend={onSendProphecy}
        onOrderAction={onProphecyOrderAction}
        onLocate={onLocateProphecyOrder}
      />

      {/* Character inspection panel (overlaps right panel) */}
      <CharacterPanel
        character={inspectChar}
        onClose={onClosePanel}
        onAssignJob={onAssignJob}
        onUnassignJob={onUnassignJob}
        jobSystem={jobSystem}
        availableTools={availableTools}
        onEquipTool={onEquipTool}
        onRepairTool={onRepairTool}
        onTakeControl={onTakeControl}
        onDivineUpgrade={onDivineUpgrade}
        onManualActivity={onManualActivity}
        manualCommands={divineCommands}
        divineSystem={divineSystem}
        divineEnergy={hudState.divineEnergy}
        controlled={hudState.controlledVillagerId === inspectChar?.id}
      />
      <DivinePanel
        energy={hudState.divineEnergy}
        powers={hudState.divinePowers}
        onUsePower={powerId => onDivinePower?.(powerId, hudState.controlledVillagerId ?? inspectChar?.id ?? hudState.selectedCharacter?.id)}
      />

      {/* Notification feed (top-right, left of char panel) */}
      <NotificationFeed
        alerts={hudState.alerts ?? []}
        onDismiss={onDismissAlert}
        onLocate={onLocate}
      />

      {/* Population panel (floating, left side) */}
      {hudState.showPopulationPanel && (
        <PopulationPanel
          villagers={allVillagers}
          onFocus={onFocusVillager}
          onClose={onTogglePopulation}
        />
      )}

      {/* Resource panel (floating, left side) */}
      {hudState.showResourcePanel && (
        <ResourcePanel
          resources={hudState.resources ?? {}}
          storageBuildings={hudState.storageBuildings ?? []}
          onClose={onToggleResources}
          onLocate={onLocateResource ?? onLocate}
        />
      )}
      {hudState.showEconomyPanel && (
        <EconomyPanel
          economy={hudState.economy}
          neighbors={hudState.neighbors ?? []}
          recruitments={hudState.recruitments ?? []}
          arrivals={hudState.arrivals ?? []}
          caravan={hudState.caravan}
          inventory={hudState.resources ?? {}}
          onClose={onToggleEconomy}
          onSetWage={amount => onEconomyAction?.('wage', amount)}
          onSetFoodPrice={(itemId, price) => onEconomyAction?.('foodPrice', itemId, price)}
          onSetRations={amount => onEconomyAction?.('rations', amount)}
          onRecruit={(settlementId, requirements, budget) => onEconomyAction?.('recruit', settlementId, requirements, budget)}
          onGetRecruitmentQuote={onGetRecruitmentQuote}
          onArrivalAction={(arrivalId, action) => onEconomyAction?.('arrival', arrivalId, action)}
          onTrade={(action, itemId, quantity) => onEconomyAction?.('trade', action, itemId, quantity)}
        />
      )}
      {hudState.showAnimalDefensePanel && (
        <AnimalDefensePanel
          animals={hudState.animals}
          combat={hudState.combat}
          villagers={allVillagers}
          resources={hudState.resources ?? {}}
          characterMode={hudState.characterMode}
          onTame={animalId => onAnimalAction?.('tame', animalId)}
          onButcher={animalId => onAnimalAction?.('butcher', animalId)}
          onAttack={animalId => onAnimalAction?.('attack', animalId)}
          onEquip={(villagerId, slot, itemId) => onAnimalAction?.('equip', villagerId, slot, itemId)}
          onClose={onToggleAnimals}
        />
      )}
      {hudState.showBuildPanel && (
        <BuildPanel
          construction={construction}
          projects={hudState.constructionProjects ?? []}
          buildings={hudState.constructedBuildings ?? []}
          selection={hudState.buildSelection}
          rotation={hudState.buildRotation}
          preview={hudState.buildPreview}
          onSelect={onSelectBuild}
          onRotate={onRotateBuild}
          onRefresh={onRefreshConstruction}
          onManageWorker={onManageWorker}
          onSetWorkplacePriority={onSetWorkplacePriority}
          productionSystem={productionSystem}
          villagers={allVillagers}
          onClose={onToggleBuild}
        />
      )}

      <BottomBar
        hudState={hudState}
        onDeselect={onDeselect}
      />
    </div>
  );
}
