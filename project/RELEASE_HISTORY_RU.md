# История релизов LUBRICA

## 1.0.34.0 RC1 — R9 (кандидат, 01.12.2026)

PASS 9 на `7603184eae7403f69a792df0bc669a03c386dd66`: [Chromium и распакованный ZIP](https://github.com/shonentez-afk/LUBRICA/actions/runs/46610898482) — SUCCESS. [Полная регрессия](https://github.com/shonentez-afk/LUBRICA/actions/runs/46610898506) — FAILURE: ровно два тестовых вызова (project-memory: недостающие записи новой версии; устаревшая проверка версии 1.0.33.51+). Все функциональные тесты PASS 8/R9 на этой сборке прошли. Исправлены только проверка минимальной версии и документация; новая полная CI обязательна, старый FAILURE не переименовывать в PASS.

- `releases/RELEASE_1_0_34_0_R9_RC1_RU.md`;
- `acceptance/LUBRICA_1_0_34_0_REGRESSION_ACCEPTANCE.txt`;
- отдельный runtime-only ZIP; без заводского JSON; ручная приёмка не завершена.

## 1.0.33.71 RC — Task Readiness & Safe Physical Analog (Stage 3)

- 7-шаговая read-only готовность каждого мероприятия с переходом к следующему действию;
- компактная очередь во вкладке «Контроль»;
- экспертное обоснование без навязанных OEM-данных;
- перенос по аналогу только при подтверждённой фактической схеме, без изменения approved/OEM/fact;
- нормы и интервалы из аналога записываются только как предложения;
- отдельные targeted и full regression;
- `releases/RELEASE_1_0_33_71_TASK_READINESS_SAFE_ANALOG.md`;
- `acceptance/LUBRICA_1_0_33_71_REGRESSION_ACCEPTANCE.txt`.


## 1.0.33.70 RC — Engineer Candidate Decisions (Stage 2)

- четыре инженерных решения по импортированным ТМЦ во вкладке «Контроль»;
- обязательные reason/evidence и physical confirmation;
- создание точек через существующий CandidateFinalizer;
- provenance, history, preview/transaction, safe undo, import/source drift;
- Stage 2 targeted + full regression;
- `releases/RELEASE_1_0_33_70_CANDIDATE_DECISIONS_STAGE2.md`;
- `acceptance/LUBRICA_1_0_33_70_REGRESSION_ACCEPTANCE.txt`.


## 1.0.33.69 RC — Plant Point Safety & Candidate Review Queue (Stage 1)

- инженерные read-only проверки условно обслуживаемых SKF sealed spherical и master-data материалов;
- очередь component candidates по реальному оборудованию, без виртуальных точек;
- targeted test и full regression;
- Issues #11–#14 продолжаются, пользовательский JSON не изменяется;
- `releases/RELEASE_1_0_33_69_PLANT_POINT_STAGE1.md`;
- `acceptance/LUBRICA_1_0_33_69_PLANT_POINT_STAGE1_ACCEPTANCE.md`.


## 1.0.33.68 RC

- PP-53736 full-machine acceptance на реальной production DB;
- runtime-hour planning: explicit first date + optional hours/day forecast;
- GitHub CI full regression PASS;
- field blockers #1–#3 сохранены как review/unresolved.
- `LUBRICA_1_0_33_68_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_68_PP53736_FULL_MACHINE_ACCEPTANCE.md`
- `RELEASE_1_0_33_68_PP53736_FULL_MACHINE_RUNTIME_PLANNING.md`


Индекс документов, сохранённых внутри текущего release candidate 1.0.33.68 (production predecessor 1.0.33.67).

- `LUBRICA_1_0_33_50_INTEGRATION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_51_INTEGRATION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_52_INTEGRATION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_53_INTEGRATION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_53_TARGETED_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_54_FLEET_BEARING_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_59_REAL_FLEET_ACCEPTANCE.json`
- `LUBRICA_1_0_33_59_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_60_CURRENT_FLEET_ACCEPTANCE.json`
- `LUBRICA_1_0_33_60_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_61_BONFIGLIOLI_FILL_ACCEPTANCE.json`
- `LUBRICA_1_0_33_61_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_62_BONFIGLIOLI_APPLY_ACCEPTANCE.json`
- `LUBRICA_1_0_33_62_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_63_PP53736_REAL_BASE_ACCEPTANCE.json`
- `LUBRICA_1_0_33_63_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_65_PP53736_BEARING_ACCEPTANCE.json`
- `LUBRICA_1_0_33_65_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_66_PP53736_GEARBOX_ACCEPTANCE.json`
- `LUBRICA_1_0_33_66_REGRESSION_ACCEPTANCE.txt`
- `LUBRICA_1_0_33_67_PP53736_GEARBOX_ACCEPTANCE.json`
- `LUBRICA_1_0_33_67_PP53736_GEARBOX_ACCEPTANCE.md`
- `LUBRICA_1_0_33_67_REGRESSION_ACCEPTANCE.txt`
- `RELEASE_1_0_6_MODAL_HOTFIX.md`
- `RELEASE_1_0_7_CANDIDATE_STRUCTURE_MAPPING_HOTFIX.md`
- `RELEASE_1_0_8_MAP_GROUPING_HOTFIX.md`
- `RELEASE_1_0_9_WORKSPACE_REFRESH_HOTFIX.md`
- `RELEASE_1_0_10_CANDIDATE_CLASSIFIER_LIFECYCLE_HOTFIX.md`
- `RELEASE_1_0_11_STRUCTURE_DELETE_LIFECYCLE_HOTFIX.md`
- `RELEASE_1_0_12_BEARING_LIBRARY_EXPANSION.md`
- `RELEASE_1_0_13_CALCULATION_TASK_SCHEDULE_HOTFIX.md`
- `RELEASE_1_0_14_PROJECT_NAME_TILE_TOGGLE_HOTFIX.md`
- `RELEASE_1_0_15_SAFE_REJECTED_COMPONENT_DELETE.md`
- `RELEASE_1_0_16_BEARING_FULL_FILL_CALCULATION_AUDIT.md`
- `RELEASE_1_0_17_SKF_MASS_QUICK_CALC.md`
- `RELEASE_1_0_18_CONTROL_ORPHAN_POINT_FIX.md`
- `RELEASE_1_0_19_DELETED_CANDIDATE_POINT_LIFECYCLE_FIX.md`
- `RELEASE_1_0_20_MAP_POINT_ORDERING_QA_FIX.md`
- `RELEASE_1_0_21_ANALOG_POINT_PROFILE_TRANSFER.md`
- `RELEASE_1_0_22_ANALOG_SELECTION_CONTEXT_FIX.md`
- `RELEASE_1_0_23_DIRECT_MATERIAL_SELECTION_UX_FIX.md`
- `RELEASE_1_0_24_GEARBOX_CALCULATION_CONTEXT_SEW_LIBRARY.md`
- `RELEASE_1_0_25_UNIT_DRIVE_WORM_GEARBOX_LIBRARY.md`
- `RELEASE_1_0_26_1_MULTI_OEM_CALCULATION_LOGIC_AUDITED.md`
- `RELEASE_1_0_26_2_MULTI_OEM_CALCULATION_UI_APPROVAL_AUDIT.md`
- `RELEASE_1_0_26_3_SIMPLIFIED_BEARING_CALCULATOR_UX.md`
- `RELEASE_1_0_26_4_BEARING_CALCULATION_SOURCE_REGISTRY.md`
- `RELEASE_1_0_26_5_NSK_BEARING_UNITS_DATABASE.md`
- `RELEASE_1_0_26_6_NSK_FULL_HOUSED_UNITS_ALL_OEM_SOURCE_AUDIT.md`
- `RELEASE_1_0_26_7_NSK_HOUSED_UI_SOURCE_HOTFIX.md`
- `RELEASE_1_0_26_8_BEARING_CALCULATOR_SAVE_SOURCE_HOTFIX.md`
- `RELEASE_1_0_26_9_BEARING_CALCULATOR_FULL_UX_LOGIC_AUDIT.md`
- `RELEASE_1_0_26_MULTI_OEM_BEARING_ENGINE.md`
- `RELEASE_1_0_27_1_UNIFIED_AUTO_INTERVAL_RECALC_AUDIT.md`
- `RELEASE_1_0_27_2_UNIVERSAL_BEARING_METHOD_2_0.md`
- `RELEASE_1_0_27_3_OPERATING_BEARING_MAINTENANCE_CYCLE.md`
- `RELEASE_1_0_27_4_AUTO_DEFAULT_RPM_STALE_RECALC.md`
- `RELEASE_1_0_27_5_HOUSED_BEARING_ANTI_OVERGREASING.md`
- `RELEASE_1_0_27_6_HOUSED_RELUBE_ONLY_POLICY.md`
- `RELEASE_1_0_27_7_INTERVAL_APPROVAL_RECALC_HOTFIX.md`
- `RELEASE_1_0_27_8_SERVICE_MESSAGE_DEDUP_UX.md`
- `RELEASE_1_0_27_9_RUNTIME_HOURS_UI_SYNC_HOTFIX.md`
- `RELEASE_1_0_27_10_STATUS_SEMANTICS_TABLE_WIDTH_UX.md`
- `RELEASE_1_0_27_11_STICKY_COLUMNS_OVERLAP_HOTFIX.md`
- `RELEASE_1_0_27_12_CONTROL_NOISE_CLEANUP.md`
- `RELEASE_1_0_27_13_GEARBOX_RECOGNITION_CALCULATION_AUDIT.md`
- `RELEASE_1_0_27_14_INA_VLU20_SLEWING_RING_LIBRARY.md`
- `RELEASE_1_0_27_15_VLU_SIMPLE_MODE_COMPLETION_UX.md`
- `RELEASE_1_0_27_16_VLU_SLEWING_SCOPE_HOTFIX.md`
- `RELEASE_1_0_27_17_STICKY_HEADER_OPACITY_HOTFIX.md`
- `RELEASE_1_0_27_18_STICKY_HEADER_STACKING_CONTEXT_HOTFIX.md`
- `RELEASE_1_0_27_19_FRANCIA_SCREW_JACK_LUBRICATION.md`
- `RELEASE_1_0_27_20_SCREW_JACK_SIMPLE_UX.md`
- `RELEASE_1_0_27_21_UNIVERSAL_CHAIN_LUBRICATION_SIMPLE_UX.md`
- `RELEASE_1_0_27_22_CHAIN_B_SERIES_08_28_ROWS.md`
- `RELEASE_1_0_27_23_CHAIN_DESIGNATION_NORMALIZATION_HOTFIX.md`
- `RELEASE_1_0_27_24_LOCATION_COLUMN_SCROLL_UX_HOTFIX.md`
- `RELEASE_1_0_27_25_LOCATION_SPACING_STRIPE_CLEANUP.md`
- `RELEASE_1_0_27_26_MAP_UNIFIED_SCROLL_STRIPE_FIX.md`
- `RELEASE_1_0_27_27_COMPACT_QUANTITY_COLUMN_UX.md`
- `RELEASE_1_0_27_28_UNIVERSAL_3_2_VERSION_SYNCHRONIZATION.md`
- `RELEASE_1_0_27_29_POINT_RENAME_SHARED_COMPONENT_HOTFIX.md`
- `RELEASE_1_0_27_30_FAN_CLASSIFIER_ACTUAL_SUPPORTS_HOTFIX.md`
- `RELEASE_1_0_27_31_FAN_NO_VIRTUAL_SUPPORTS_UX.md`
- `RELEASE_1_0_27_UNIFIED_SIMPLE_APPROVAL_UX.md`
- `RELEASE_1_0_28_1_INTEGRATED_BLOCK_POSITION_UX.md`
- `RELEASE_1_0_28_2_FAN_ASSET_MOTOR_STRUCTURE_UX.md`
- `RELEASE_1_0_28_2_REGRESSION_NOTE.md`
- `RELEASE_1_0_28_3_FAN_CLASSIFIER_FILTER_UX.md`
- `RELEASE_1_0_28_4_DIRECT_DRIVE_LUBRICATION_DOMAIN_UX.md`
- `RELEASE_1_0_28_5_MOTOR_TREE_DEDUP_UX.md`
- `RELEASE_1_0_28_6_MANUAL_FAN_MOTOR_PARITY.md`
- `RELEASE_1_0_28_7_CANDIDATE_FAN_ARRANGEMENT_PARITY.md`
- `RELEASE_1_0_28_8_TROESTER_OEM_TWO_PORT_POLICY.md`
- `RELEASE_1_0_28_FAN_BEARING_ARRANGEMENT_ENGINE.md`
- `RELEASE_1_0_28_REGRESSION_AUDIT.md`
- `RELEASE_1_0_29_1_ZLG_OEM_METHOD_RESOLVER.md`
- `RELEASE_1_0_29_2_REITZ_ZLG_APPLICATION_OEM_PRIORITY.md`
- `RELEASE_1_0_29_3_SIMPLE_MODE_AUTO_OEM_RESOLVER.md`
- `RELEASE_1_0_29_4_BEARING_POLICY_CONTEXT_AUDIT.md`
- `RELEASE_1_0_29_LUBRICATION_DOMAIN_CLEANUP_ENGINE.md`
- `RELEASE_1_0_30_1_REITZ_SNL_OEM_PRIORITY_CONTEXT_AUDIT.md`
- `RELEASE_1_0_30_2_NSK_AUTO_OEM_RESOLVER_AUDIT.md`
- `RELEASE_1_0_30_3_CALCULATION_UI_UX_CONSOLIDATION.md`
- `RELEASE_1_0_30_4_CALCULATION_UI_RESULT_LIFECYCLE_FIX.md`
- `RELEASE_1_0_30_5_EXPERT_CALCULATION_CONTEXT_PARAMETER_OEM_RESOLVER.md`
- `RELEASE_1_0_30_6_BEARING_UI_CONTEXT_REGRESSION.md`
- `RELEASE_1_0_30_7_OPERATING_CONDITIONS_UX_FIX.md`
- `RELEASE_1_0_30_8_RENEWAL_APPROVAL_FALLBACK_UX_FIX.md`
- `RELEASE_1_0_30_9_CONTEXT_AWARE_FULL_RENEWAL_UI_REGRESSION.md`
- `RELEASE_1_0_30_10_EXPERT_RESULT_SIMPLIFICATION_UX.md`
- `RELEASE_1_0_30_SKF_SNL_LUBRICATION_ENGINE.md`
- `RELEASE_1_0_31_1_CALCULATION_UI_PRESENTER_CONSOLIDATION.md`
- `RELEASE_1_0_31_2_SOURCE_REGISTRY_CONSOLIDATION_OFFLINE_EVIDENCE.md`
- `RELEASE_1_0_31_3_MULTI_OEM_OFFLINE_DATASET_EXPANSION.md`
- `RELEASE_1_0_31_4_NON_BEARING_SOURCE_REGISTRY_OFFLINE_EVIDENCE.md`
- `RELEASE_1_0_31_5_OFFLINE_TABLE_UX_NON_BEARING_PROVENANCE.md`
- `RELEASE_1_0_31_6_CHAIN_SCREW_JACK_SOURCE_UX.md`
- `RELEASE_1_0_31_7_GEARBOX_CONTEXT_OEM_RESOLVER_SOURCE_UX.md`
- `RELEASE_1_0_31_8_UNIFIED_CALCULATOR_UI_UX.md`
- `RELEASE_1_0_31_9_SOURCE_REGISTRY_MODAL_UX_FIX.md`
- `RELEASE_1_0_31_10_FULL_OFFLINE_TABLE_LOCALIZATION_SOURCE_INTEGRITY.md`
- `RELEASE_1_0_31_11_SOURCE_INTEGRITY_COMPLETENESS_AUDIT.md`
- `RELEASE_1_0_31_12_UX_UI_INTEGRATION_AUDIT.md`
- `RELEASE_1_0_31_13_TROESTER_FERRARI_OEM_CALCULATION.md`
- `RELEASE_1_0_31_14_TROESTER_FERRARI_OEM_COMPLETION.md`
- `RELEASE_1_0_31_14_TROESTER_FERRARI_OEM_METHOD_COMPLETION_AUDIT.md`
- `RELEASE_1_0_31_15_TROESTER_POINT_BEARING_SOURCE.md`
- `RELEASE_1_0_31_16_VENTAPP_MACHINE_OEM_PRIORITY.md`
- `RELEASE_1_0_31_17_BEARING_RENEWAL_LIFECYCLE_TDZ_HOTFIX.md`
- `RELEASE_1_0_31_18_CURRENT_CALC_SOURCE_TRACE_UX.md`
- `RELEASE_1_0_31_19_TROESTER_AUTOMATIC_TF_DIAGRAM.md`
- `RELEASE_1_0_31_CALCULATION_ARCHITECTURE_CONSOLIDATION.md`
- `RELEASE_1_0_32_1_CALCULATION_RESULT_UX.md`
- `RELEASE_1_0_32_2_CALCULATION_EVIDENCE_UX.md`
- `RELEASE_1_0_32_3_CALCULATION_EVIDENCE_RUNTIME_HOTFIX.md`
- `RELEASE_1_0_32_4_LOCAL_DATASET_BUTTON_VISIBILITY_HOTFIX.md`
- `RELEASE_1_0_32_5_SIMPLE_RENEWAL_VISIBILITY_UX_REGRESSION_AUDIT.md`
- `RELEASE_1_0_32_6_POINT_CARD_CONSOLIDATION_EVIDENCE_TEXT_FLOW.md`
- `RELEASE_1_0_32_7_STATUS_WORKFLOW_UX.md`
- `RELEASE_1_0_32_8_VENTAPP_MACHINE_OEM_APPLY_GUARD.md`
- `RELEASE_1_0_32_9_TROESTER_TF_2D_OEM_GUARD.md`
- `RELEASE_1_0_32_10_TROESTER_TF_OFFLINE_CHART_2D_DIGITIZATION.md`
- `RELEASE_1_0_32_11_POINT_WORKFLOW_COMPACT_LAYOUT_HOTFIX.md`
- `RELEASE_1_0_32_12_FULL_UX_REGRESSION_AUDIT.md`
- `RELEASE_1_0_32_13_TECHNICAL_DEBT_CLEANUP.md`
- `RELEASE_1_0_32_14_OPERATING_CONDITION_RECALC_HOTFIX.md`
- `RELEASE_1_0_32_15_UNIVERSAL_CONDITION_SOURCE_ALIGNMENT_HOTFIX.md`
- `RELEASE_1_0_32_16_CALCULATION_TO_TASK_SYNCHRONIZATION_HOTFIX.md`
- `RELEASE_1_0_33_1_MOTOR_OEM_CALCULATION_ENGINE.md`
- `RELEASE_1_0_33_2_ABB_FLEET_BEARING_MAPPING.md`
- `RELEASE_1_0_33_3_MOTOR_CALCULATOR_UX_PARITY.md`
- `RELEASE_1_0_33_4_MOTOR_FLEET_OEM_COVERAGE.md`
- `RELEASE_1_0_33_5_REMAINING_MOTOR_FLEET_COVERAGE.md`
- `RELEASE_1_0_33_6_MOTOR_TASK_SYNC_UNIFIED_CARDS.md`
- `RELEASE_1_0_33_7_MOTOR_OEM_AUTOFILL_PROVENANCE_UI_AUDIT.md`
- `RELEASE_1_0_33_8_MOTOR_SIDE_SUMMARY_AUTHORITY_FIX.md`
- `RELEASE_1_0_33_9_TASK_STATUS_DEDUP_UX.md`
- `RELEASE_1_0_33_10_PARTIAL_AREA4_UPDATE_IMPORT.md`
- `RELEASE_1_0_33_11_CONVEYOR_ARRANGEMENT_ENGINE_UX_AUDIT.md`
- `RELEASE_1_0_33_12_CONVEYOR_STRUCTURE_ENTRYPOINT_UX.md`
- `RELEASE_1_0_33_13_CONVEYOR_FOUR_SUPPORTS_CONTEXT_QUEUE.md`
- `RELEASE_1_0_33_14_MANUAL_CONVEYOR_CONSTRUCTOR_PARITY.md`
- `RELEASE_1_0_33_15_CONVEYOR_BEARING_SUPPORT_ASSIGNMENT.md`
- `RELEASE_1_0_33_16_UNIFIED_EQUIPMENT_CONSTRUCTOR_CARDS.md`
- `RELEASE_1_0_33_17_CONVEYOR_LIVE_TEMPLATE_REFRESH.md`
- `RELEASE_1_0_33_18_CONVEYOR_SERVICE_LOCATION_NAMING.md`
- `RELEASE_1_0_33_19_CONVEYOR_GENERIC_SHAFT_ROLE_AND_TMC_DISPLAY_FIX.md`
- `RELEASE_1_0_33_20_HOUSED_UNIT_LIBRARY_GAP_FIX.md`
- `RELEASE_1_0_33_21_HOUSED_UNIT_FLEET_UNIVERSAL_COVERAGE.md`
- `RELEASE_1_0_33_22_UNIVERSAL_ROTATING_ASSEMBLY_CONSTRUCTOR.md`
- `RELEASE_1_0_33_23_ROTATING_TASK_DEDUP_FIX.md`
- `RELEASE_1_0_33_24_ROTATING_BEARING_MATERIAL_MODE_FIX.md`
- `RELEASE_1_0_33_25_CHAIN_GEARBOX_TASK_SYNC_FIX.md`
- `RELEASE_1_0_33_26_UNIFIED_CALCULATION_MODULE_UX_AUDIT.md`
- `RELEASE_1_0_33_27_GEARBOX_FLEET_OEM_UX.md`
- `RELEASE_1_0_33_28_BONFIGLIOLI_U_UFB_FILL_EQUIVALENCE.md`
- `RELEASE_1_0_33_29_GEARBOX_MOUNTING_POSITION_RESOLVER_UX.md`
- `RELEASE_1_0_33_30_GEARBOX_COMMON_CALCULATOR_UI.md`
- `RELEASE_1_0_33_31_GEARBOX_RESULT_SOURCE_CONSISTENCY_UX.md`
- `RELEASE_1_0_33_32_GEARBOX_INTERVAL_RESOLVER_COMPLETION.md`
- `RELEASE_1_0_33_33_GEARBOX_APPLY_TO_TASK_APPROVAL_SYNC.md`
- `RELEASE_1_0_33_34_CONVEYOR_SEPARATE_GEARBOX_AUTO_POINT.md`
- `RELEASE_1_0_33_35_CONVEYOR_CANDIDATE_CLEANUP_OPTIONAL_SELECTION.md`
- `RELEASE_1_0_33_36_ROSSI_MRV63_OIL_FILL_INTERVAL_FIX.md`
- `RELEASE_1_0_33_37_GEARBOX_OEM_INTERVAL_DEFAULT_REGRESSION_AUDIT.md`
- `RELEASE_1_0_33_38_ROSSI_INTERVAL_RESOLVER_FULL_GEARBOX_AUDIT.md`
- `RELEASE_1_0_33_39_BONFIGLIOLI_OEM_INTERVAL_RESOLVER.md`
- `RELEASE_1_0_33_40_CONVEYOR_INCLUDE_LABEL_LAYOUT_HOTFIX.md`
- `RELEASE_1_0_33_41_BEARING_TYPE_SERIES_RESOLUTION_FIX.md`
- `RELEASE_1_0_33_42_SPHERICAL_ROLLER_SERIES_LIBRARY_EXPANSION.md`
- `RELEASE_1_0_33_43_CONVEYOR_SNL_HOUSING_CONTEXT_FIX.md`
- `RELEASE_1_0_33_44_UNIFIED_SHAFT_BEARING_SUPPORT_CONTEXT.md`
- `RELEASE_1_0_33_45_RECOVERY_STORAGE_QUOTA_FIX.md`
- `RELEASE_1_0_33_46_CONVEYOR_FIELD_LAYOUT_HOTFIX.md`
- `RELEASE_1_0_33_47_CHAIN_SCRAPER_CONVEYOR_CONSTRUCTOR.md`
- `RELEASE_1_0_33_48_OSCILLATING_LINKAGE_ARRANGEMENT.md`
- `RELEASE_1_0_33_49_OSCILLATING_LINKAGE_INTEGRATION_HOTFIX.md`
- `RELEASE_1_0_33_50_REAL_BASE_SAFETY_HOTFIX.md`
- `RELEASE_1_0_33_51_OSCILLATING_SINGLE_MODE_UX.md`
- `RELEASE_1_0_33_52_SKF_BS2_2208_BEARING_LIBRARY.md`
- `RELEASE_1_0_33_53_UKF211_HOUSED_UNIT_LIBRARY.md`
- `RELEASE_1_0_33_54_FLEET_BEARING_LIBRARY_COMPLETION.md`
- `RELEASE_1_0_33_55_GEARBOX_OIL_TC_SCOPE_HOTFIX.md`
- `RELEASE_1_0_33_56_BONFIGLIOLI_C412_P_RECOGNITION_HOTFIX.md`
- `RELEASE_1_0_33_57_GEARBOX_FLEET_COMPLETION_CROSS_OEM_GUARD.md`
- `RELEASE_1_0_33_58_PERSISTED_GEARBOX_BINDING_MIGRATION_HOTFIX.md`
- `RELEASE_1_0_33_59_FULL_GEARBOX_OEM_DATASET_AUDIT.md`
- `RELEASE_1_0_33_60_CURRENT_FLEET_GEARBOX_OEM_COVERAGE.md`
- `RELEASE_1_0_33_61_LEGACY_BONFIGLIOLI_FILL_FIX.md`
- `RELEASE_1_0_33_62_BONFIGLIOLI_APPLY_QUANTITY_PERSISTENCE_HOTFIX.md`
- `RELEASE_1_0_33_63_IZOTEH_PP53736_LUBRICATION_CONSTRUCTOR.md`
- `RELEASE_1_0_33_64_IZOTEH_PP53736_MANUAL_ADD_PARITY.md`
- `RELEASE_1_0_33_65_PP53736_PHYSICAL_BEARING_POSITIONS.md`
- `RELEASE_1_0_33_66_PP53736_GEARBOX_OEM_COMPLETION.md`
- `RELEASE_1_0_33_67_PP53736_GEARBOX_PERSISTENCE_INTERVAL_EVIDENCE.md`
- `STAGE9_9_RELEASE_1_0_5_AUDIT.md`


## R9.1 — единый интерфейс LUBRICA (01.12.2026)
Резервная подтверждённая сборка **1.0.34.0 RC1 (R9)**: коммит `f7646d4acfec247702ca39d83ee3c16768ae4ac6`, обе CI SUCCESS ([регрессия #46611891048](https://github.com/shonentez-afk/LUBRICA/actions/runs/46611891048), [Chromium #46611891029](https://github.com/shonentez-afk/LUBRICA/actions/runs/46611891029)), [ZIP 15468177536](https://github.com/shonentez-afk/LUBRICA/actions/runs/46611891048/artifacts/15468177536). Эта сборка не заменяется до приёмки R9.1.

**R9.1 — LUBRICA 1.0.34.1 RC1, Native Workflow Integration.** Устранена надстройка в «Кандидатах»: основная таблица остаётся единственной, групповой разбор открывается из «Структуры»/«Кандидатов» в штатной модальной оболочке. «Карта» — отдельное заполнение отсутствующих норм; «Контроль» — явное групповое утверждение и переходы в штатные карточки; «Маршруты» — существующий автоматический мастер без параллельного создания маршрутов; сложные сроки — существующий календарь/план смазочных работ. Дашборд дополнен готовностью действующих мероприятий и следующим действием; технический импорт JSON доступен в «Настройках» как инженерный инструмент. Общие CSS-компоненты диалогов, QA и таблиц, закреплённые действия, выбор области по ID, защита от неоднозначных названий. При смене области неподтверждённый выбор сбрасывается, предварительный просмотр не меняет базу. Все ядра расчёта, проверки транзакций, маршрутов и схема JSON 2.0 сохранены. Область массовой операции: предприятие/линия/участок; конкретная машина — существующая карточка/конструктор или явный выбор её ТМЦ. Отдельный массовый фильтр ядра по оборудованию не введён.

Добавлен `test/test_r9_1_native_workflow_browser.py`: настоящий index.html через file://, два одинаково названных участка на разных линиях, создание подтверждённой точки, предпросмотр без записи, сохранение области при переходе к нормам и утверждению, отдельная проверка невыбранной линии, штатные маршруты/календарь, дашборд, инженерный экспорт и 1280 px. Новая CI и ZIP `LUBRICA_1_0_34_1_R9_1_RC1` ещё требуют подтверждения. Тексты встроенного руководства дополнены; старые скриншоты R8.2 не выдаются за новый интерфейс. Новые снимки генерирует браузерная CI.

Открыто: ручная проверка Windows Edge/file:// и актуальная заводская копия, инженерное подтверждение оставшихся физических мест и OEM-норм, эксплуатационная готовность/ППР. PR #24 остаётся draft, main и R8.2 не меняются, частные данные не публикуются.


## R9.2 — 1.0.34.3 RC1 (02.12.2026)

Резервная подтвержденная точка: 1.0.34.1 RC2, `df07a8fd38b39a328fac1e4c3ae953bb83187d35`, полная CI [46619944003](https://github.com/shonentez-afk/LUBRICA/actions/runs/46619944003) и Chromium [46619943986](https://github.com/shonentez-afk/LUBRICA/actions/runs/46619943986) SUCCESS. R9.2 — накопительный новый кандидат. Рабочая ветка `feature/r9-plant-completion-20261201`; PR #24 draft. Main и R8.2 не меняются.

Реализация: штатная Структура → «Подготовить карту» → физические группы валов/опор и независимых цепных контуров. Существующий финализатор, справочники и калькуляторы; подтвержденное дополнение импортированной структуры. Неполные данные, закрытые подшипники, общая подача и исключенный охват защищены. Сохраненные проверенные группы используются как локальные инженерные шаблоны, сравниваются модель, состав ТМЦ и дочерние механизмы. Выбирается область и конкретные машины; физическая применимость подтверждается отдельно. Не более 12 машин/600 мест за проход. Дополнение отсутствующего ТМЦ при точной OEM-идентичности и отсутствии иных противоречий требует отдельного подтверждения. Существующие точки и старые нормы/маршруты не изменяются; неподходящие и частично разобранные машины пропускаются. Транзакция отдельной машины атомарна; чужие нормы и утверждение не переносятся. Повторный запуск не создает дублей.

Подтверждено локально: JS syntax, два синтетических теста `test/test_r9_2_structure_recovery.js`, `test/test_r9_2_batch_recovery.js`; последний 16 точек/мероприятий у двух машин, 1 дополнительный ТМЦ, 4 пропуска, в том числе откат частично подготовленной машины. `test/test_r9_2_private_batch.js <локальный JSON>`: на временной копии полной базы (1188 позиций) тестовые 6+6 опор у пары машин, повторное открытие и отсутствие дублей; искусственные подтверждения, исходный файл не изменен. Частные данные не публикуются. Браузерный сценарий добавлен в CI, локальный Chromium блокирует file:// (ERR_BLOCKED_BY_ADMINISTRATOR). Полная CI текущего коммита, визуальная приемка, ручной Windows Edge, специализированные конфигурации и обновление иллюстраций — открыто. Локальный pilot ZIP не считать промышленным релизом. Подробности: [docs/R9_2_STRUCTURE_RECOVERY_PILOT_RU.md](../docs/R9_2_STRUCTURE_RECOVERY_PILOT_RU.md).


## R9.3 — 1.0.34.4 RC1 (02.12.2026)

Резервная подтвержденная точка: 1.0.34.3 RC1, `4eab7b997adc08c31537cee0176f8b95ec02aa39`, [полная CI 46844234940](https://github.com/shonentez-afk/LUBRICA/actions/runs/46844234940) и [Chromium 46844234964](https://github.com/shonentez-afk/LUBRICA/actions/runs/46844234964) SUCCESS, [ZIP 15586385326](https://github.com/shonentez-afk/LUBRICA/actions/runs/46844234940/artifacts/15586385326). R9.3 — новый кандидат в рабочей ветке feature/r9-plant-completion-20261201, PR #24 draft. Main и R8.2 не меняются.

Реализация: Структура → Подготовить карту → Профильные агрегаты → Разобрать агрегаты. Редукторы (точный OEM, монтажное положение, полость и пробки), вентиляторы (Fan/Motor Asset, корпус/масленки, прямой привод и REITZ KXE ZLG), двигатели (DE/NDE, OEM и индивидуальная табличка). Группы по одинаковому исполнению, явное подтверждение каждой позиции, область по ID, не более 12 машин; штатные PlantBatch и калькуляторы. Серия native preview/apply, отдельный отказ машины, общий guard/commit/undo, существующие точки и маршруты защищены. Сравнение JSON проверяет значения, а не порядок ключей объектов; порядок массивов сохраняется. Вентиляторные газоходы, рамы и группирующие позиции исключаются из профильного предложения, а не становятся новыми точками. Нормы с донора не копируются. Существующие частичные схемы, неясный OEM, общая подача и полная замена SNL — штатное индивидуальное редактирование.

Локально PASS test/test_r9_3_special_recovery.js (7 точек/9 мероприятий, SEW KHF47 M1 0.8 л, независимые 3000 ч / 6 мес., REITZ ZLG316AA 96 г/2760 ч на канал в синтетических условиях, DE/NDE, прямой привод, отдельный отказ, undo), обе R9.2 регрессии, JS syntax, py_compile. PASS test/test_r9_3_private_special.js на временной копии полной базы: 361 редуктор/233 доступны, 218 двигателей/195 доступны, 24 вентилятора/1 доступен; два редуктора, 2 точки/4 мероприятия, повторное открытие, нет дублей, прежние маршруты и утверждения сохранены. Подтверждения искусственные, оригинальный JSON не записан и не публикуется. Локальный pilot ZIP проверен по CRC и SHA256. Chromium локально блокирует file:// (ERR_BLOCKED_BY_ADMINISTRATOR), новый браузерный тест и полная CI ожидают выполнения. Ручная приемка Edge, специализированные системы качания/центральной подачи, фактическое инженерное подтверждение и обновление иллюстраций — открыто. Подробности: docs/R9_3_SPECIAL_RECOVERY_RU.md.


## R9.4 — 1.0.34.5 RC1 (02.12.2026)

Резервная полностью подтвержденная точка: 1.0.34.3 RC1, `4eab7b997adc08c31537cee0176f8b95ec02aa39`, full CI 46844234940 и Chromium 46844234964 SUCCESS, ZIP 15586385326. R9.3 `106995e49815869b6cd766852d56165ff54aeb19`: [full 46846925608 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/46846925608), [Chromium 46846925232 FAILURE](https://github.com/shonentez-afk/LUBRICA/actions/runs/46846925232) на проверке отображения 0.8 в предпросмотре редуктора; предыдущие тесты R9.1/R9.2 PASS. Подробные результаты R9.3 открыты сразу; тест сохранен. R9.4 — новый кандидат в feature/r9-plant-completion-20261201, PR #24 draft; main и R8.2 не меняются.

Реализация R9.4: расширены штатные профильные транзакции для качания и централизованной подачи. Индивидуальная схема по фактическим элементам, число записей соединений и явных исключений, уникальные места, проверка всех ТМЦ; без автоматического копирования физических соединений. Система подачи: одинаковая подтвержденная доза на выход, один общий цикл, проверенные физические выходы в выбранной ветке, запрет повторного выхода и перекрывающихся действующих ручных операций. Только одна операция контроля подачи; старые нормы и маршруты не изменяются. В предпросмотре видны потребность, подача и отклонение. SKF LAGD выделен как одноточечный лубрикатор, источник https://www.skf.com/group/productinfo/productid-LAGD; замена картриджа требует отдельного профиля, неклассифицированный инжектор — разбора ТМЦ. Контроль полноты выбранной ветки (read-only): вопросы к конструкции, неразобранные ТМЦ, конфликты связей и подачи, задачи/нормы, отсутствие мероприятий, контекст. Наличие точек или отсутствие замечаний не доказывают физическую полноту. Существующие карты не переписываются.

Локально PASS: все JS вне vendor syntax, test_r9_4_systems_recovery.js, test_r9_3_special_recovery.js, две R9.2 регрессии, Python py_compile. Синтетически проверены 1 обслуживаемое соединение, исключения, запрет дублей, 2 выхода по 2 мл = 4 мл/цикл, одна операция контроля, область, запрет двойной подачи, старые задачи/маршруты, undo и reopen. Read-only test_r9_4_private_completeness.js на полной частной базе PASS, точная область и неизменность; исходный JSON не записывался, частные данные/фактические записи не публикуются. Локальный pilot ZIP CRC/SHA256 PASS. Локальный Chromium file:// ERR_BLOCKED_BY_ADMINISTRATOR; новая full CI и браузерный сценарий еще не подтверждены. Ручная приемка Edge, уточнение физических схем и норм, профиль автоматических одноточечных лубрикаторов, сверка старых точек, документация и визуальные материалы открыты. Подробности: docs/R9_4_SYSTEMS_COMPLETENESS_RU.md.


## R9.5 — 1.0.34.6 RC1 (02.12.2026)

Резервная полностью подтвержденная точка: 1.0.34.5 RC1, `869cde22211737e34e5892a0309012a0d1f88b8a`, [full 46853850263 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/46853850263), [Chromium 46853850185 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/46853850185), [ZIP 15589009287](https://github.com/shonentez-afk/LUBRICA/actions/runs/46853850263/artifacts/15589009287). R9.5 — новый кандидат в feature/r9-plant-completion-20261201, PR #24 draft. Main и R8.2 не меняются.

Реализация R9.5: Структура → Подготовить карту → Разбор ТМЦ по группам. Точная область и группировка по идентичности/категории/статусу, пакет до 300 записей. Безопасная классификация и конструктивный контекст через PlantBatch; индивидуально подтвержденные решения одной точной группы; переход к существующему профильному конструктору, никаких физических количеств из строк ТМЦ. LAGD — отдельный профиль SKF для точных поддерживаемых предзаполненных исполнений с пластичной смазкой 60/125 мл; подтверждение одной фактической точки, материала, маркировки, условий и регламента. Замена целой единицы и контроль подачи отдельно, два мероприятия на проверке, без автоматического утверждения. Номинальный объем/настройка не являются гарантированной подачей. Защита от двойной подачи, закрытой опоры, изменения материалов, интервалов и связей. OEM: https://www.skf.com/group/productinfo/productid-LAGD . Масляные и неизвестные исполнения не автоматизируются. Ранее утвержденные карты, нормы, маршруты и история защищены.

Локально PASS: все JS вне vendor syntax; Python py_compile; test_r9_5_tmc_recovery.js, R9.2 обе регрессии, R9.3 и R9.4. Синтетически — точная область при одинаковых именах участков, read-only preview, исключение конфликта, LAGD 125 мл, замена 3 мес. и отдельный контроль 7 дн. при подтвержденной настройке 4 мес.; эти цифры тестовые, не заводские рекомендации. Штатное инженерное утверждение, формирование черновиков маршрутов, блокировки материала, закрытой опоры, дубля подачи, изменения интервала, reopen. PASS test_r9_5_private_tmc.js на временной копии полной частной базы: 4258 записей очереди, 2051 точная группа, 2091 безопасная (1243 классификации, 848 контекстов), выбранные 100 записей: 60 классификаций и 40 контекстов; ноль новых точек и мероприятий, старые записи и маршруты неизменны, исходные байты JSON сохранены. 3 LAGD 125 мл; нет совпадающих утвержденных материалов/доступных подтвержденных связанных точек, ничего не назначено автоматически. Частные данные не публикуются. Локальный pilot ZIP CRC/SHA256 PASS, 243 файла. Chromium file:// ERR_BLOCKED_BY_ADMINISTRATOR; CI R9.5 и ручная приемка Edge еще не подтверждены. Массовое заполнение недостающих параметров однотипного оборудования, сквозной UX и сверка всей карты, фактическое инженерное подтверждение и обновление руководства остаются открытыми. Подробности: docs/R9_5_TMC_RECOVERY_RU.md.


## R9.6 — 1.0.34.7 RC1 (03.12.2026)

Резервная полностью подтвержденная точка: 1.0.34.6 RC1, `cb655bceddb546dd26ad8b5e8c65a4b6ff02acc1`, [full 46864964750 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/46864964750), [Chromium 46864964849 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/46864964849), [ZIP 15594739932](https://github.com/shonentez-afk/LUBRICA/actions/runs/46864964750/artifacts/15594739932). R9.6 — новый кандидат в feature/r9-plant-completion-20261201, PR #24 draft. Main и R8.2 не меняются.

Реализация R9.6: Структура → «Открыть план заполнения». Пять шагов: точная очередь ТМЦ с переходом к штатному конструктору, фактическая конструкция, нормы, инженерное утверждение, новые черновики маршрутов. Сохранение выбранной ветки, точный отбор мероприятий по ID; расчеты, приемка и маршруты через прежние движки. Прямые штатные инструменты оставлены для индивидуальной проработки. Вкладка норм: только реально доступные изменения из сохраненных расчетов/утвержденных целевых материалов, без новых справочных доз; общий документ только для одной точной группы подтвержденных обслуживаемых ручных подшипниковых опор или независимых стандартных ручных цепей. Различия геометрии, исполнения, длины цепи, подачи, условий и материала разделяют группы. Подтверждение каждой позиции и фактического режима, не более 300 мероприятий. Не перезаписывать сохраненные и сложные сроки, защищенные записи, не создавать новую физическую схему. Применимость проверяется при предпросмотре и запись норм повторно проверяется после штатной нормализации, неизменность прочих данных. Устаревший предпросмотр отклоняется. Утверждение отдельное, через PlantAcceptance; только новые черновики через PlantRouteBridge, на уровне предприятия/линии/участка; отдельная машина не расширяет область маршрутов скрыто.

Локально PASS test/test_r9_6_workflow.js: синтетическая точная область с одноименными участками, сохраненный расчет, общий документ для одинаковых опор и цепей, несовместимая геометрия, различная длина цепи, материал, неподтвержденное физическое место, сложный интервал, устаревший предпросмотр, утверждение 2 операций, один черновик, reopen/idempotence. PASS обе R9.2 регрессии, R9.3, R9.4 и R9.5, JS syntax вне vendor, Python py_compile. На временной копии полной частной базы: 983 машины, 4258 ТМЦ в очереди; 503 активных мероприятия в охвате, 335 требуют данных, 50 подготовлены к утверждению, 118 утверждены, 110 готовы, 54 готовы без маршрута. Ровно 6 мероприятий имеют доступные сохраненные дополнения; применение, сохранность всех прочих записей и маршрутов, reopen и повторный preview с нулевым изменением PASS. Ноль существующих точек проходит полный строгий фильтр группового ввода из документа: требуется фактическое подтверждение обслуживаемости. Новые физические подтверждения не выдуманы. Исходные байты JSON неизменны, частная база не публикуется. Анализ полного JSON около 9–10 с в Node VM, не браузерный замер. Локальный pilot ZIP, 245 файлов, CRC и SHA256 PASS. Локальный Chromium file:// ERR_BLOCKED_BY_ADMINISTRATOR; полный CI и браузер R9.6 пока не подтверждены. Обновлен текст встроенного руководства, изображения R8.2. Открыто: CI и визуальная приемка, ручной Edge, упрощение вопросов для старых физических мест, заводское инженерное подтверждение и обновление реальных скриншотов. Подробности: docs/R9_6_UNIFIED_WORKFLOW_RU.md.


## R9.7 — 1.0.34.8 RC1 (03.12.2026)

Резервная полностью подтвержденная точка: 1.0.34.6 RC1, `cb655bceddb546dd26ad8b5e8c65a4b6ff02acc1`, full 46864964750 и Chromium 46864964849 SUCCESS, ZIP 15594739932. R9.6 `aa7fecfc704efbca159791fec700cf4bd3691a3d`: [full 47008854272 SUCCESS](https://github.com/shonentez-afk/LUBRICA/actions/runs/47008854272), [Chromium 47008854309 FAILURE](https://github.com/shonentez-afk/LUBRICA/actions/runs/47008854309) на проверке группового выбора, все предыдущие браузерные сценарии PASS. ZIP R9.6 15672278941 — не полностью принятый кандидат. В R9.7 выбор по устойчивой сигнатуре исполнения вместо порядкового номера, тест проверяет точные ID строк и счетчик. Исправление браузера еще не подтверждено CI. R9.7 — новый кандидат в feature/r9-plant-completion-20261201, PR #24 draft. Main и R8.2 не меняются.

Реализация R9.7: единый план → Конструкция → «Исправить старые связи» (штатный PP-53736 repair, точная область ID выбранной ветки) и «Сверить существующие точки». Без создания новой точки/мероприятия, без изменения норм, утверждения и маршрутов. Выбор до 300 точек одной группы фактического исполнения, маркировки, геометрии, длины цепи и сохраненного способа подачи, явная сверка каждой позиции и источника, отдельное подтверждение независимого ручного обслуживания цепей. Только обычные обслуживаемые подшипники/ручные цепи либо подтвержденная идентичность существующей опоры PP-53736 (связи корня, дочернего механизма, узла, источника и списка точек). Неподтвержденные, защищенные, конфликтные и специальные профили остаются индивидуальными. PP-53736 сохраняет специальный профиль и OEM-логику; групповые обычные нормы для него заблокированы. В точке записываются только status, serviceMode, отсутствующие feedMethod/location, engineeringSources.physical; существующее место не заменяется. Checked commit, сверка полной ожидаемой записи после нормализации, stale guard, undo. Статус нормы/маршрута не утверждается.

Локально PASS: test/test_r9_7_physical.js (сверка старых точек, ноль новых записей, сохранность задач/норм, запрет закрытых опор и центральной подачи, старые доказательства, область, stale/undo/reopen; цепь с отдельным подтверждением; точный PP-53736 repair, generic norm guard; сквозной путь в два утверждения и черновик). PASS обе R9.2 регрессии, R9.3–R9.6, JS syntax, Python py_compile. На временной копии полной частной базы: 428 подшипниковых/цепных точек в области, 15 доступны до исправления, 413 блокированы (208 из-за старых связей PP-53736, 104 защищены, 72 специальные, 29 прочие). Исправлено 14 старых ссылок; после этого 223 доступны в 12 группах, 205 блокированы. Тестово подтверждены 20 опор PP-53736, обычные групповые нормы для них не открылись, остальные записи и маршруты неизменны, reopen и повторный запуск PASS. Более ранний тест 7 цепных точек дал 6 доступных для дополнения норм. Все подтверждения искусственные, не реальные заводские заключения. Исходные байты JSON сохранены, частные данные не публикуются. Pilot ZIP CRC/SHA256 PASS, 245 файлов. Локальный Chromium file:// и локальный HTTP ERR_BLOCKED_BY_ADMINISTRATOR; полная CI и браузер R9.7 пока не подтверждены. Текст руководства дополнен, иллюстрации R8.2. Открыто: CI, ручной Edge, комплексная UX и производительность, сверка иных 72+29 точек штатными профилями, фактическое инженерное подтверждение, обновление скриншотов. Подробности: docs/R9_7_PHYSICAL_REVIEW_RU.md.
