import { Composition } from 'remotion';
import { CapyFull } from './capy/CapyFull';
import { STYLE_IDS } from './capy/style';
import { TOTAL } from './capy/timing';
import { LoutreV2 } from './scenes/LoutreV2';
import { LoutreFable } from './fable/LoutreFable';
import { VoxLoutre } from './scenes/VoxLoutre';
import { PovLoutre } from './scenes/PovLoutre';
import { DisneyLoutre } from './scenes/DisneyLoutre';
import { BlocsSmoke } from './blocs/test/Smoke';
import { CastorTestMonde } from './blocs/castor/tests/TestMonde';
import { CastorTestPerso } from './blocs/castor/tests/TestCastor';
import { CastorTestHabillage } from './blocs/castor/tests/TestHabillage';
import { BarrageCastor } from './blocs/castor/BarrageCastor';
import { DURATION as CASTOR_DURATION } from './blocs/castor/timing';
import { MarqueALogo, MarqueAPlanche } from './blocs/marque/a/Planche';
import { MarqueBLogo, MarqueBPlanche } from './blocs/marque/b/Planche';
import { MarqueCLogo, MarqueCPlanche } from './blocs/marque/c/Planche';
import { MarqueDLogo, MarqueDPlanche } from './blocs/marque/d/Planche';
import { MarqueTest } from './blocs/marque/TestMarque';
import { MarqueBanniere } from './blocs/marque/banniere/Banniere';
import { BarrageLong } from './blocs/barrage/BarrageLong';
import { ChapitreSeul } from './blocs/barrage/tests/Chapitre';
import { CHAPITRES, DURATION as BARRAGE_DURATION } from './blocs/barrage/timing';
import { BarrageTestEau } from './blocs/barrage/tests/TestEau';
import { BarrageTestHumain } from './blocs/barrage/tests/TestHumain';
import { BarrageTestCastor } from './blocs/barrage/tests/TestCastor';
import { BarrageTestGeo } from './blocs/barrage/tests/TestGeo';
import { BarrageTestDecors } from './blocs/barrage/tests/TestDecors';
import { BarrageTestHabillage } from './blocs/barrage/tests/TestHabillage';
import { PyramideLong } from './blocs/pyramide/PyramideLong';
import { ParachuteLong } from './blocs/parachute/ParachuteLong';
import { WombatLong } from './blocs/wombat/WombatLong';
import { ChapitreSeul as WombatChapitreSeul } from './blocs/wombat/tests/Chapitre';
import { CHAPITRES as WOMBAT_CHAPITRES, DURATION as WOMBAT_DURATION } from './blocs/wombat/timing';
import { WombatMiniature } from './blocs/wombat/Miniature';
import { WombatTestWombat } from './blocs/wombat/tests/TestWombat';
import { WombatTestBush } from './blocs/wombat/tests/TestBush';
import { WombatTestObjets } from './blocs/wombat/tests/TestObjets';
import { WombatTestHabillage } from './blocs/wombat/tests/TestHabillage';
import { PontLong } from './blocs/pont/PontLong';
import { ChapitreSeul as PontChapitreSeul } from './blocs/pont/tests/Chapitre';
import { CHAPITRES as PONT_CHAPITRES, DURATION as PONT_DURATION } from './blocs/pont/timing';
import { PontMiniature } from './blocs/pont/Miniature';
import { PontTestPont } from './blocs/pont/tests/TestPont';
import { PontTestLondres } from './blocs/pont/tests/TestLondres';
import { PontTestArizona } from './blocs/pont/tests/TestArizona';
import { PontTestHumains } from './blocs/pont/tests/TestHumains';
import { PontTestObjets } from './blocs/pont/tests/TestObjets';
import { PontTestHabillage } from './blocs/pont/tests/TestHabillage';
import { TunnelLong } from './blocs/tunnel/TunnelLong';
import { ChapitreSeul as TunnelChapitreSeul } from './blocs/tunnel/tests/Chapitre';
import { CHAPITRES as TUNNEL_CHAPITRES, DURATION as TUNNEL_DURATION } from './blocs/tunnel/timing';
import { TunnelMiniature } from './blocs/tunnel/Miniature';
import { TunnelTestTerre } from './blocs/tunnel/tests/TestTerre';
import { TunnelTestDecors } from './blocs/tunnel/tests/TestDecors';
import { TunnelTestVoyageur } from './blocs/tunnel/tests/TestVoyageur';
import { TunnelTestHabillage } from './blocs/tunnel/tests/TestHabillage';
import { McCurdyLong } from './blocs/mccurdy/McCurdyLong';
import { ChapitreSeul as McCurdyChapitreSeul } from './blocs/mccurdy/tests/Chapitre';
import { CHAPITRES as MCCURDY_CHAPITRES, DURATION as MCCURDY_DURATION } from './blocs/mccurdy/timing';
import { McCurdyMiniature } from './blocs/mccurdy/Miniature';
import { McCurdyTestPersos } from './blocs/mccurdy/tests/TestPersos';
import { McCurdyTestTrainFantome } from './blocs/mccurdy/tests/TestTrainFantome';
import { McCurdyTestOuest } from './blocs/mccurdy/tests/TestOuest';
import { McCurdyTestFoire } from './blocs/mccurdy/tests/TestFoire';
import { McCurdyTestHabillage } from './blocs/mccurdy/tests/TestHabillage';
import { ChicagoLong } from './blocs/chicago/ChicagoLong';
import { ChapitreSeul as ChicagoChapitreSeul } from './blocs/chicago/tests/Chapitre';
import { CHAPITRES as CHICAGO_CHAPITRES, DURATION as CHICAGO_DURATION } from './blocs/chicago/timing';
import { ChicagoMiniature } from './blocs/chicago/Miniature';
import { ChicagoTestImmeubles } from './blocs/chicago/tests/TestImmeubles';
import { ChicagoTestVille } from './blocs/chicago/tests/TestVille';
import { ChicagoTestLac } from './blocs/chicago/tests/TestLac';
import { ChicagoTestPersos } from './blocs/chicago/tests/TestPersos';
import { ChicagoTestHabillage } from './blocs/chicago/tests/TestHabillage';
import { PoissonGlobeLong } from './blocs/poissonglobe/PoissonGlobeLong';
import { ChapitreSeul as PoissonGlobeChapitreSeul } from './blocs/poissonglobe/tests/Chapitre';
import { CHAPITRES as PG_CHAPITRES, DURATION as PG_DURATION } from './blocs/poissonglobe/timing';
import { PoissonGlobeMiniature } from './blocs/poissonglobe/Miniature';
import { PoissonGlobeTestPoisson } from './blocs/poissonglobe/tests/TestPoisson';
import { PoissonGlobeTestFondMarin } from './blocs/poissonglobe/tests/TestFondMarin';
import { PoissonGlobeTestPlongeurs } from './blocs/poissonglobe/tests/TestPlongeurs';
import { PoissonGlobeTestHabillage } from './blocs/poissonglobe/tests/TestHabillage';
import { HooverLong } from './blocs/hoover/HooverLong';
import { ChapitreSeul as HooverChapitreSeul } from './blocs/hoover/tests/Chapitre';
import { CHAPITRES as HV_CHAPITRES, DURATION as HV_DURATION } from './blocs/hoover/timing';
import { HooverMiniature } from './blocs/hoover/Miniature';
import { HooverTestCanyon } from './blocs/hoover/tests/TestCanyon';
import { HooverTestChantier } from './blocs/hoover/tests/TestChantier';
import { HooverTestPersos } from './blocs/hoover/tests/TestPersos';
import { HooverTestObjets } from './blocs/hoover/tests/TestObjets';
import { HooverTestHabillage } from './blocs/hoover/tests/TestHabillage';
import { ChaloupeLong } from './blocs/chaloupe/ChaloupeLong';
import { ChapitreSeul as ChaloupeChapitreSeul } from './blocs/chaloupe/tests/Chapitre';
import { CHAPITRES as CL_CHAPITRES, DURATION as CL_DURATION } from './blocs/chaloupe/timing';
import { ChaloupeMiniature } from './blocs/chaloupe/Miniature';
import { ChaloupeTestMer } from './blocs/chaloupe/tests/TestMer';
import { ChaloupeTestChaloupe } from './blocs/chaloupe/tests/TestChaloupe';
import { ChaloupeTestPersos } from './blocs/chaloupe/tests/TestPersos';
import { ChaloupeTestTribunal } from './blocs/chaloupe/tests/TestTribunal';
import { ChaloupeTestHabillage } from './blocs/chaloupe/tests/TestHabillage';
import { TermitesLong } from './blocs/termites/TermitesLong';
import { ChapitreSeul as TermitesChapitreSeul } from './blocs/termites/tests/Chapitre';
import { CHAPITRES as TM_CHAPITRES, DURATION as TM_DURATION } from './blocs/termites/timing';
import { TermitesMiniature } from './blocs/termites/Miniature';
import { TermitesTestPersos } from './blocs/termites/tests/TestPersos';
import { TermitesTestPaysage } from './blocs/termites/tests/TestPaysage';
import { TermitesTestSousSol } from './blocs/termites/tests/TestSousSol';
import { TermitesTestEchelle } from './blocs/termites/tests/TestEchelle';
import { TermitesTestHabillage } from './blocs/termites/tests/TestHabillage';
import { GibraltarLong } from './blocs/gibraltar/GibraltarLong';
import { ChapitreSeul as GibraltarChapitreSeul } from './blocs/gibraltar/tests/Chapitre';
import { CHAPITRES as GB_CHAPITRES, DURATION as GB_DURATION } from './blocs/gibraltar/timing';
import { GibraltarMiniature } from './blocs/gibraltar/Miniature';
import { GibraltarTestMaquette } from './blocs/gibraltar/tests/TestMaquette';
import { GibraltarTestDetroit } from './blocs/gibraltar/tests/TestDetroit';
import { GibraltarTestFondMarin } from './blocs/gibraltar/tests/TestFondMarin';
import { GibraltarTestHabillage } from './blocs/gibraltar/tests/TestHabillage';
import { MaisonLong } from './blocs/maison/MaisonLong';
import { ChapitreSeul as MaisonChapitreSeul } from './blocs/maison/tests/Chapitre';
import { CHAPITRES as MS_CHAPITRES, DURATION as MS_DURATION } from './blocs/maison/timing';
import { MaisonMiniature } from './blocs/maison/Miniature';
import { MaisonTestMaison } from './blocs/maison/tests/TestMaison';
import { MaisonTestInterieur } from './blocs/maison/tests/TestInterieur';
import { MaisonTestHabillage } from './blocs/maison/tests/TestHabillage';
import { ToilettesLong } from './blocs/toilettes/ToilettesLong';
import { ChapitreSeul as ToilettesChapitreSeul } from './blocs/toilettes/tests/Chapitre';
import { CHAPITRES as WC_CHAPITRES, DURATION as WC_DURATION } from './blocs/toilettes/timing';
import { ToilettesMiniature } from './blocs/toilettes/Miniature';
import { ToilettesTestPlomberie } from './blocs/toilettes/tests/TestPlomberie';
import { ToilettesTestJardin } from './blocs/toilettes/tests/TestJardin';
import { ToilettesTestHabillage } from './blocs/toilettes/tests/TestHabillage';
import { DinosLong } from './blocs/dinos/DinosLong';
import { ChapitreSeul as DinosChapitreSeul } from './blocs/dinos/tests/Chapitre';
import { CHAPITRES as DINO_CHAPITRES, DURATION as DINO_DURATION } from './blocs/dinos/timing';
import { DinosMiniature } from './blocs/dinos/Miniature';
import { DinosTestPredateurs } from './blocs/dinos/tests/TestPredateurs';
import { DinosTestHerbivores } from './blocs/dinos/tests/TestHerbivores';
import { DinosTestForet } from './blocs/dinos/tests/TestForet';
import { DinosTestVoyageur } from './blocs/dinos/tests/TestVoyageur';
import { DinosTestCamp } from './blocs/dinos/tests/TestCamp';
import { DinosTestHabillage } from './blocs/dinos/tests/TestHabillage';
import { GratteCielLong } from './blocs/gratteciel/GratteCielLong';
import { ChapitreSeul as GratteCielChapitreSeul } from './blocs/gratteciel/tests/Chapitre';
import { CHAPITRES as GC_CHAPITRES, DURATION as GC_DURATION } from './blocs/gratteciel/timing';
import { GratteCielMiniature } from './blocs/gratteciel/Miniature';
import { GratteCielTestTour } from './blocs/gratteciel/tests/TestTour';
import { GratteCielTestSol } from './blocs/gratteciel/tests/TestSol';
import { GratteCielTestSommet } from './blocs/gratteciel/tests/TestSommet';
import { GratteCielTestReseaux } from './blocs/gratteciel/tests/TestReseaux';
import { GratteCielTestEffets } from './blocs/gratteciel/tests/TestEffets';
import { GratteCielTestHabillage } from './blocs/gratteciel/tests/TestHabillage';
import { PasDeTirLong } from './blocs/pasdetir/PasDeTirLong';
import { ChapitreSeul as PasDeTirChapitreSeul } from './blocs/pasdetir/tests/Chapitre';
import { CHAPITRES as PDT_CHAPITRES, DURATION as PDT_DURATION } from './blocs/pasdetir/timing';
import { PasDeTirTestFusee } from './blocs/pasdetir/tests/TestFusee';
import { PasDeTirTestSite } from './blocs/pasdetir/tests/TestSite';
import { PasDeTirTestEquipements } from './blocs/pasdetir/tests/TestEquipements';
import { PasDeTirTestCrawler } from './blocs/pasdetir/tests/TestCrawler';
import { PasDeTirTestEffets } from './blocs/pasdetir/tests/TestEffets';
import { PasDeTirTestHabillage } from './blocs/pasdetir/tests/TestHabillage';
import { PasDeTirMiniature } from './blocs/pasdetir/Miniature';
import { ChapitreSeul as ParachuteChapitreSeul } from './blocs/parachute/tests/Chapitre';
import { CHAPITRES as PARACHUTE_CHAPITRES, DURATION as PARACHUTE_DURATION } from './blocs/parachute/timing';
import { ParachuteTestObjets } from './blocs/parachute/tests/TestObjets';
import { ParachuteTestMule } from './blocs/parachute/tests/TestMule';
import { ParachuteTestCastor } from './blocs/parachute/tests/TestCastor';
import { ParachuteTestGarde } from './blocs/parachute/tests/TestGarde';
import { ParachuteTestDecorsNature } from './blocs/parachute/tests/TestDecorsNature';
import { ParachuteTestDecorsInterieurs } from './blocs/parachute/tests/TestDecorsInterieurs';
import { ParachuteTestHabillage } from './blocs/parachute/tests/TestHabillage';
import { ParachuteMiniature } from './blocs/parachute/Miniature';
import { ChapitreSeul as PyramideChapitreSeul } from './blocs/pyramide/tests/Chapitre';
import { CHAPITRES as PYRAMIDE_CHAPITRES, DURATION as PYRAMIDE_DURATION } from './blocs/pyramide/timing';
import { PyramideTestKit } from './blocs/pyramide/tests/TestKit';
import { PyramideTestPyramide } from './blocs/pyramide/tests/TestPyramide';
import { PyramideTestPlateau } from './blocs/pyramide/tests/TestPlateau';
import { PyramideTestOuvrier } from './blocs/pyramide/tests/TestOuvrier';
import { PyramideTestObjets } from './blocs/pyramide/tests/TestObjets';
import { PyramideTestConvoi } from './blocs/pyramide/tests/TestConvoi';
import { PyramideTestMondo } from './blocs/pyramide/tests/TestMondo';
import { PyramideTestHabillage } from './blocs/pyramide/tests/TestHabillage';
import { PyramideMiniature } from './blocs/pyramide/Miniature';


export const RemotionRoot: React.FC = () => (
  <>
    {STYLE_IDS.map((s) => (
      <Composition key={s} id={`Capy-${s}`} component={CapyFull} defaultProps={{ style: s, withAudio: false }} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="LoutreV2" component={LoutreV2} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DisneyLoutre" component={DisneyLoutre} durationInFrames={120} fps={24} width={1080} height={1920} />
    <Composition id="PovLoutre" component={PovLoutre} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="VoxLoutre" component={VoxLoutre} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BlocsSmoke" component={BlocsSmoke} durationInFrames={60} fps={30} width={1080} height={1920} />
    <Composition id="CastorTestMonde" component={CastorTestMonde} durationInFrames={CASTOR_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="CastorTestPerso" component={CastorTestPerso} durationInFrames={CASTOR_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="CastorTestHabillage" component={CastorTestHabillage} durationInFrames={CASTOR_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="MarqueALogo" component={MarqueALogo} durationInFrames={90} fps={30} width={1080} height={1080} />
    <Composition id="MarqueAPlanche" component={MarqueAPlanche} durationInFrames={90} fps={30} width={1600} height={2000} />
    <Composition id="MarqueBLogo" component={MarqueBLogo} durationInFrames={90} fps={30} width={1080} height={1080} />
    <Composition id="MarqueBPlanche" component={MarqueBPlanche} durationInFrames={90} fps={30} width={1600} height={2000} />
    <Composition id="MarqueCLogo" component={MarqueCLogo} durationInFrames={90} fps={30} width={1080} height={1080} />
    <Composition id="MarqueCPlanche" component={MarqueCPlanche} durationInFrames={90} fps={30} width={1600} height={2000} />
    <Composition id="MarqueDLogo" component={MarqueDLogo} durationInFrames={90} fps={30} width={1080} height={1080} />
    <Composition id="MarqueDPlanche" component={MarqueDPlanche} durationInFrames={90} fps={30} width={1600} height={2000} />
    <Composition id="MarqueTest" component={MarqueTest} durationInFrames={150} fps={30} width={1080} height={1920} />
    <Composition id="MarqueBanniere" component={MarqueBanniere} durationInFrames={30} fps={30} width={2560} height={1440} />
    <Composition id="BarrageLong" component={BarrageLong} durationInFrames={BARRAGE_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={c} id={`Barrage${c}`} component={ChapitreSeul} defaultProps={{ chap: c }} durationInFrames={CHAPITRES[c].to - CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="BarrageTestEau" component={BarrageTestEau} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageTestHumain" component={BarrageTestHumain} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageTestCastor" component={BarrageTestCastor} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageTestGeo" component={BarrageTestGeo} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageTestDecors" component={BarrageTestDecors} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageTestHabillage" component={BarrageTestHabillage} durationInFrames={BARRAGE_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="BarrageCastor" component={BarrageCastor} durationInFrames={CASTOR_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="PyramideLong" component={PyramideLong} durationInFrames={PYRAMIDE_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`p${c}`} id={`Pyramide${c}`} component={PyramideChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={PYRAMIDE_CHAPITRES[c].to - PYRAMIDE_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`ph${c}`} id={`Pyramide${c}Habille`} component={PyramideChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={PYRAMIDE_CHAPITRES[c].to - PYRAMIDE_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="PyramideTestKit" component={PyramideTestKit} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestPyramide" component={PyramideTestPyramide} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestPlateau" component={PyramideTestPlateau} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestOuvrier" component={PyramideTestOuvrier} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestObjets" component={PyramideTestObjets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestConvoi" component={PyramideTestConvoi} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestMondo" component={PyramideTestMondo} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PyramideTestHabillage" component={PyramideTestHabillage} durationInFrames={PYRAMIDE_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="PyramideMiniature" component={PyramideMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteLong" component={ParachuteLong} durationInFrames={PARACHUTE_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`pa${c}`} id={`Parachute${c}`} component={ParachuteChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={PARACHUTE_CHAPITRES[c].to - PARACHUTE_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`pah${c}`} id={`Parachute${c}Habille`} component={ParachuteChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={PARACHUTE_CHAPITRES[c].to - PARACHUTE_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="ParachuteTestObjets" component={ParachuteTestObjets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestMule" component={ParachuteTestMule} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestCastor" component={ParachuteTestCastor} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestGarde" component={ParachuteTestGarde} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestDecorsNature" component={ParachuteTestDecorsNature} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestDecorsInterieurs" component={ParachuteTestDecorsInterieurs} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteTestHabillage" component={ParachuteTestHabillage} durationInFrames={PARACHUTE_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="ParachuteMiniature" component={ParachuteMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="WombatLong" component={WombatLong} durationInFrames={WOMBAT_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`wo${c}`} id={`Wombat${c}`} component={WombatChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={WOMBAT_CHAPITRES[c].to - WOMBAT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`woh${c}`} id={`Wombat${c}Habille`} component={WombatChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={WOMBAT_CHAPITRES[c].to - WOMBAT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="WombatTestWombat" component={WombatTestWombat} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="WombatTestBush" component={WombatTestBush} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="WombatTestObjets" component={WombatTestObjets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="WombatTestHabillage" component={WombatTestHabillage} durationInFrames={WOMBAT_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="WombatMiniature" component={WombatMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="PontLong" component={PontLong} durationInFrames={PONT_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`po${c}`} id={`Pont${c}`} component={PontChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={PONT_CHAPITRES[c].to - PONT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`poh${c}`} id={`Pont${c}Habille`} component={PontChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={PONT_CHAPITRES[c].to - PONT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="PontTestPont" component={PontTestPont} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PontTestLondres" component={PontTestLondres} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PontTestArizona" component={PontTestArizona} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PontTestHumains" component={PontTestHumains} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PontTestObjets" component={PontTestObjets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PontTestHabillage" component={PontTestHabillage} durationInFrames={PONT_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="PontMiniature" component={PontMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="TunnelLong" component={TunnelLong} durationInFrames={TUNNEL_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`tu${c}`} id={`Tunnel${c}`} component={TunnelChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={TUNNEL_CHAPITRES[c].to - TUNNEL_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`tuh${c}`} id={`Tunnel${c}Habille`} component={TunnelChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={TUNNEL_CHAPITRES[c].to - TUNNEL_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="TunnelTestTerre" component={TunnelTestTerre} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TunnelTestDecors" component={TunnelTestDecors} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TunnelTestVoyageur" component={TunnelTestVoyageur} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TunnelTestHabillage" component={TunnelTestHabillage} durationInFrames={TUNNEL_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="TunnelMiniature" component={TunnelMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyLong" component={McCurdyLong} durationInFrames={MCCURDY_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`mc${c}`} id={`McCurdy${c}`} component={McCurdyChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={MCCURDY_CHAPITRES[c].to - MCCURDY_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`mch${c}`} id={`McCurdy${c}Habille`} component={McCurdyChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={MCCURDY_CHAPITRES[c].to - MCCURDY_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="McCurdyTestPersos" component={McCurdyTestPersos} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyTestTrainFantome" component={McCurdyTestTrainFantome} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyTestOuest" component={McCurdyTestOuest} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyTestFoire" component={McCurdyTestFoire} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyTestHabillage" component={McCurdyTestHabillage} durationInFrames={MCCURDY_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="McCurdyMiniature" component={McCurdyMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoLong" component={ChicagoLong} durationInFrames={CHICAGO_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`chi${c}`} id={`Chicago${c}`} component={ChicagoChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={CHICAGO_CHAPITRES[c].to - CHICAGO_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`chih${c}`} id={`Chicago${c}Habille`} component={ChicagoChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={CHICAGO_CHAPITRES[c].to - CHICAGO_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="ChicagoTestImmeubles" component={ChicagoTestImmeubles} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoTestVille" component={ChicagoTestVille} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoTestLac" component={ChicagoTestLac} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoTestPersos" component={ChicagoTestPersos} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoTestHabillage" component={ChicagoTestHabillage} durationInFrames={CHICAGO_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="ChicagoMiniature" component={ChicagoMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="PoissonGlobeLong" component={PoissonGlobeLong} durationInFrames={PG_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`pg${c}`} id={`PoissonGlobe${c}`} component={PoissonGlobeChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={PG_CHAPITRES[c].to - PG_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((c) => (
      <Composition key={`pgh${c}`} id={`PoissonGlobe${c}Habille`} component={PoissonGlobeChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={PG_CHAPITRES[c].to - PG_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="PoissonGlobeTestPoisson" component={PoissonGlobeTestPoisson} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PoissonGlobeTestFondMarin" component={PoissonGlobeTestFondMarin} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PoissonGlobeTestPlongeurs" component={PoissonGlobeTestPlongeurs} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PoissonGlobeTestHabillage" component={PoissonGlobeTestHabillage} durationInFrames={PG_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="PoissonGlobeMiniature" component={PoissonGlobeMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="HooverLong" component={HooverLong} durationInFrames={HV_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`hv${c}`} id={`Hoover${c}`} component={HooverChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={HV_CHAPITRES[c].to - HV_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`hvh${c}`} id={`Hoover${c}Habille`} component={HooverChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={HV_CHAPITRES[c].to - HV_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="HooverTestCanyon" component={HooverTestCanyon} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="HooverTestChantier" component={HooverTestChantier} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="HooverTestPersos" component={HooverTestPersos} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="HooverTestObjets" component={HooverTestObjets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="HooverTestHabillage" component={HooverTestHabillage} durationInFrames={HV_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="HooverMiniature" component={HooverMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeLong" component={ChaloupeLong} durationInFrames={CL_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`cl${c}`} id={`Chaloupe${c}`} component={ChaloupeChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={CL_CHAPITRES[c].to - CL_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`clh${c}`} id={`Chaloupe${c}Habille`} component={ChaloupeChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={CL_CHAPITRES[c].to - CL_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="ChaloupeTestMer" component={ChaloupeTestMer} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeTestChaloupe" component={ChaloupeTestChaloupe} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeTestPersos" component={ChaloupeTestPersos} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeTestTribunal" component={ChaloupeTestTribunal} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeTestHabillage" component={ChaloupeTestHabillage} durationInFrames={CL_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="ChaloupeMiniature" component={ChaloupeMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="TermitesLong" component={TermitesLong} durationInFrames={TM_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`tm${c}`} id={`Termites${c}`} component={TermitesChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={TM_CHAPITRES[c].to - TM_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`tmh${c}`} id={`Termites${c}Habille`} component={TermitesChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={TM_CHAPITRES[c].to - TM_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="TermitesTestPersos" component={TermitesTestPersos} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TermitesTestPaysage" component={TermitesTestPaysage} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TermitesTestSousSol" component={TermitesTestSousSol} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TermitesTestEchelle" component={TermitesTestEchelle} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="TermitesTestHabillage" component={TermitesTestHabillage} durationInFrames={TM_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="TermitesMiniature" component={TermitesMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="GibraltarLong" component={GibraltarLong} durationInFrames={GB_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`gb${c}`} id={`Gibraltar${c}`} component={GibraltarChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={GB_CHAPITRES[c].to - GB_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`gbh${c}`} id={`Gibraltar${c}Habille`} component={GibraltarChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={GB_CHAPITRES[c].to - GB_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="GibraltarTestMaquette" component={GibraltarTestMaquette} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GibraltarTestDetroit" component={GibraltarTestDetroit} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GibraltarTestFondMarin" component={GibraltarTestFondMarin} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GibraltarTestHabillage" component={GibraltarTestHabillage} durationInFrames={GB_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="GibraltarMiniature" component={GibraltarMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="MaisonLong" component={MaisonLong} durationInFrames={MS_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`ms${c}`} id={`Maison${c}`} component={MaisonChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={MS_CHAPITRES[c].to - MS_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`msh${c}`} id={`Maison${c}Habille`} component={MaisonChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={MS_CHAPITRES[c].to - MS_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="MaisonTestMaison" component={MaisonTestMaison} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="MaisonTestInterieur" component={MaisonTestInterieur} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="MaisonTestHabillage" component={MaisonTestHabillage} durationInFrames={MS_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="MaisonMiniature" component={MaisonMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="ToilettesLong" component={ToilettesLong} durationInFrames={WC_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`wc${c}`} id={`Toilettes${c}`} component={ToilettesChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={WC_CHAPITRES[c].to - WC_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`wch${c}`} id={`Toilettes${c}Habille`} component={ToilettesChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={WC_CHAPITRES[c].to - WC_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="ToilettesTestPlomberie" component={ToilettesTestPlomberie} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ToilettesTestJardin" component={ToilettesTestJardin} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="ToilettesTestHabillage" component={ToilettesTestHabillage} durationInFrames={WC_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="ToilettesMiniature" component={ToilettesMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="DinosLong" component={DinosLong} durationInFrames={DINO_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`dino${c}`} id={`Dinos${c}`} component={DinosChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={DINO_CHAPITRES[c].to - DINO_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`dinoh${c}`} id={`Dinos${c}Habille`} component={DinosChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={DINO_CHAPITRES[c].to - DINO_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="DinosTestPredateurs" component={DinosTestPredateurs} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DinosTestHerbivores" component={DinosTestHerbivores} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DinosTestForet" component={DinosTestForet} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DinosTestVoyageur" component={DinosTestVoyageur} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DinosTestCamp" component={DinosTestCamp} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="DinosTestHabillage" component={DinosTestHabillage} durationInFrames={DINO_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="DinosMiniature" component={DinosMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielLong" component={GratteCielLong} durationInFrames={GC_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`gc${c}`} id={`GratteCiel${c}`} component={GratteCielChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={GC_CHAPITRES[c].to - GC_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`gch${c}`} id={`GratteCiel${c}Habille`} component={GratteCielChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={GC_CHAPITRES[c].to - GC_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="GratteCielTestTour" component={GratteCielTestTour} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielTestSol" component={GratteCielTestSol} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielTestSommet" component={GratteCielTestSommet} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielTestReseaux" component={GratteCielTestReseaux} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielTestEffets" component={GratteCielTestEffets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielTestHabillage" component={GratteCielTestHabillage} durationInFrames={GC_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="GratteCielMiniature" component={GratteCielMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirLong" component={PasDeTirLong} durationInFrames={PDT_DURATION} fps={30} width={1080} height={1920} />
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`pdt${c}`} id={`PasDeTir${c}`} component={PasDeTirChapitreSeul} defaultProps={{ chap: c, habillage: false }} durationInFrames={PDT_CHAPITRES[c].to - PDT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    {(['C1', 'C2', 'C3', 'C4'] as const).map((c) => (
      <Composition key={`pdth${c}`} id={`PasDeTir${c}Habille`} component={PasDeTirChapitreSeul} defaultProps={{ chap: c, habillage: true }} durationInFrames={PDT_CHAPITRES[c].to - PDT_CHAPITRES[c].from} fps={30} width={1080} height={1920} />
    ))}
    <Composition id="PasDeTirTestFusee" component={PasDeTirTestFusee} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirTestSite" component={PasDeTirTestSite} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirTestEquipements" component={PasDeTirTestEquipements} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirTestCrawler" component={PasDeTirTestCrawler} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirTestEffets" component={PasDeTirTestEffets} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirTestHabillage" component={PasDeTirTestHabillage} durationInFrames={PDT_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="PasDeTirMiniature" component={PasDeTirMiniature} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="LoutreFable" component={LoutreFable} durationInFrames={300} fps={30} width={1080} height={1920} />
  </>
);
