"""Offline orchestration tests. Fake process responses and fixtures NEVER represent Unity execution."""
import json
import os
from pathlib import Path
import struct
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile
import zlib
import native_acceptance as a

def test_xml(path, mode, *, failure=None):
    names=sorted(a.EXPECTED[mode])
    if failure=="partial": names=names[:-1]
    run=ET.Element("test-run",result="Passed",total=str(len(names)),passed=str(len(names)),failed="0",skipped="0")
    if failure=="failed": run.set("result","Failed");run.set("failed","1")
    for i,n in enumerate(names):
        ET.SubElement(run,"test-case",fullname=n if failure!="wrong" or i else "Unrelated.Test",result="Passed")
    ET.ElementTree(run).write(path,encoding="utf-8")

def pe(path, machine=0x8664):
    data=bytearray(256);data[:2]=b"MZ";struct.pack_into("<I",data,60,128);data[128:132]=b"PE\0\0";struct.pack_into("<H",data,132,machine)
    path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)

class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.base=Path(self.temp.name);self.root=self.base/"Source project with spaces";self.root.mkdir()
        (self.root/"ProjectSettings").mkdir();(self.root/"ProjectSettings/ProjectVersion.txt").write_bytes(a.VERSION_TEXT.encode("utf-8"))
        (self.root/"Packages").mkdir();a.write_json(self.root/"Packages/packages-lock.json",{"dependencies":{k:{"version":v,"depth":0,"source":"registry"} for k,v in a.DIRECT_PACKAGES.items()}})
        (self.root/"asset.txt").write_text("synthetic fixture")
        a.write_json(self.root/"SOURCE-MANIFEST.json",{"schema":1,"version":"0.10.0","files":{"asset.txt":a.digest(self.root/"asset.txt"),"ProjectSettings/ProjectVersion.txt":a.digest(self.root/"ProjectSettings/ProjectVersion.txt")}})
        self.unity=self.base/"Fake Unity.exe";self.unity.write_bytes(b"offline fixture - not executable")
        self.calls=[];self.failure=None
    def fake(self,args,cwd,env,timeout):
        argv=list(map(str,args));log=Path(argv[argv.index("-logFile")+1]);name=log.stem;self.calls.append(name)
        self.assertEqual(Path(cwd),self.root);self.assertGreater(timeout,0)
        log.write_text("SYNTHETIC OFFLINE WORKFLOW FIXTURE; NOT UNITY\n")
        if self.failure=="compile" and name=="prepare":log.write_text("file.cs(1,2): error CS1000: fixture\n");return 0
        out=Path(env["DD40_RECEIPT_DIR"]);exe=Path(env["DD40_BUILD_OUTPUT"]);run_id=env["DD40_RUN_ID"]
        if name=="first-import":
            self.assertNotIn("-batchmode",argv)
            if self.failure!="setup_bad":(self.root/"ProjectSettings/ProjectSettings.asset").write_text("PlayerSettings:\n  activeInputHandler: 1\n")
            return 0
        if name in ("prepare","build"):
            r={"schema":1,"runId":run_id,"stage":name,"unityVersion":a.VERSION,"target":"StandaloneWindows64","inputSystem":True,"urp":True,"scriptingBackend":"Mono2x",**a.PACKAGES,"result":"prepared" if name=="prepare" else "Succeeded","bytes":2000,"totalErrors":0,"outputPath":str(exe)}
            if self.failure=="version" and name=="prepare":r["unityVersion"]="2022.3.0"
            if self.failure=="wrong_package" and name=="prepare":r["urpVersion"]="17.0.3"
            if self.failure=="stale" and name=="prepare":r["runId"]="previous"
            if self.failure=="missing_prepare" and name=="prepare":return 0
            if self.failure=="build_failed" and name=="build":r["result"]="Failed"
            a.write_json(out/(name+".json"),r)
            if name=="build":
                if self.failure=="generated_assets":
                    (self.root/"Assets").mkdir(exist_ok=True)
                    (self.root/"Assets/UniversalRenderPipelineGlobalSettings.asset").write_text("synthetic generated asset")
                    (self.root/"Assets/DefaultVolumeProfile.asset").write_text("synthetic generated asset")
                pe(exe, machine=0x14c if self.failure=="x86" else 0x8664)
                pe(exe.parent/"UnityPlayer.dll")
                for rel in (exe.stem+"_Data/globalgamemanagers",exe.stem+"_Data/Managed/DD40.Runtime.dll","MonoBleedingEdge/EmbedRuntime/mono-2.0-bdwgc.dll"):
                    p=exe.parent/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b"fixture")
                if self.failure=="incomplete":(exe.parent/"UnityPlayer.dll").unlink()
        elif name in a.EXPECTED:
            self.assertNotIn("-quit",argv);self.assertIn(a.ASM[name],argv)
            if self.failure=="missing_xml" and name=="EditMode":return 0
            if self.failure=="postbuild_tamper" and name=="EditMode":(exe.parent/(exe.stem+"_Data/globalgamemanagers")).write_bytes(b"changed fixture")
            if self.failure=="postbuild_lock_tamper" and name=="EditMode":(self.root/"Packages/packages-lock.json").write_text("{}")
            if self.failure=="postbuild_source_tamper" and name=="EditMode":(self.root/"asset.txt").write_text("changed")
            test_xml(out/(name+".xml"),name,failure=("failed" if self.failure=="play_fail" and name=="PlayMode" else self.failure if name=="EditMode" else None))
        elif name=="standalone":
            self.assertNotIn("-batchmode",argv);self.assertIn("-dd40-smoke",argv)
            r={"schema":1,"runId":run_id,"unityVersion":a.VERSION,"result":"passed","errors":0,"initialized":True,"urp":True,"shaders":True,"sky":True,"camera":True,"reflection":True,"postProcessing":True,"particles":True,"debris":True,"presentationFailures":0,"practice":True,"paused":True,"reset":True,"extraAlbedos":3,"particleMasks":3,"firstContactWaves":4,"courseSwitch":True,"scenicAlbedos":3,"campaignSlots":22,"crystalTexture":True,"buildings":130,"scenicDetails":1818,"promenade":182,"totalChallenges":27,"overview":True,"membranes":12,"ticks":30,"admitted":1,"width":1280,"height":720,"colors":48,"graphicsDevice":"SYNTHETIC"}
            if self.failure=="smoke_error":r["errors"]=1
            if self.failure=="reflection_missing":r["reflection"]=False
            if self.failure=="camera_missing":r["camera"]=False
            if self.failure=="degraded_presentation":r["presentationFailures"]=1
            if self.failure=="legacy_reflection_exception":log.write_text("ArgumentException: RenderSettings.customReflection is currently not referencing a cubemap.\n")
            if self.failure=="missing_details":r["scenicDetails"]=0
            if self.failure=="missing_promenade":r["promenade"]=0
            if self.failure=="overview_error":r["overview"]=False
            if self.failure=="practice_error":r["practice"]=False
            if self.failure=="scenic_albedo_missing":r["scenicAlbedos"]=2
            if self.failure=="campaign_missing":r["campaignSlots"]=21
            if self.failure=="crystal_texture_missing":r["crystalTexture"]=False
            if self.failure=="extra_albedo_missing":r["extraAlbedos"]=2
            if self.failure=="particle_mask_missing":r["particleMasks"]=2
            if self.failure=="course_switch_failed":r["courseSwitch"]=False
            a.write_json(out/"smoke.json",r)
            if self.failure!="missing_png":
                def chunk(kind,body):return struct.pack(">I",len(body))+kind+body+struct.pack(">I",zlib.crc32(kind+body)&0xffffffff)
                content=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",1280,720,8,2,0,0,0))+chunk(b"IDAT",zlib.compress((b"\0"+b"\x80\x80\x80"*1280)*720))+chunk(b"IEND",b"")
                (out/"smoke.png").write_bytes(content[:-12] if self.failure=="truncated_png" else content)
        return 0
    def run_gate(self, failure=None, build_only=False, host="Windows", workstation=False, prompt=input):
        self.failure=failure;out=self.base/"run"
        r=a.accept(self.root,self.unity,out,build_only=build_only,executor=self.fake,os_name=host,workstation=workstation,prompt=prompt)
        self.assertTrue((out/"DD40-Native-Evidence.zip").is_file())
        self.assertTrue((out/"READ-RESULT.txt").is_file())
        return r,out
    def fails(self,failure,stage):
        r,out=self.run_gate(failure)
        self.assertEqual(r["state"],"failed");self.assertEqual(r["stage"],stage)
        self.assertFalse(list(out.glob("*SMOKE-PASSED.zip")));self.assertFalse(list(out.glob("*Windows-UNLAUNCHED.zip")));self.assertIn("error",r)
        if stage in ("EditMode","PlayMode","standalone"):
            archive=out/r["diagnosticArchive"]["name"]
            self.assertIn("DIAGNOSTIC-NOT-ACCEPTED",archive.name)
            with zipfile.ZipFile(archive) as z:
                self.assertIsNone(z.testzip())
                status=json.loads(z.read("PLAYER-STATUS.json"));self.assertFalse(status["accepted"])
                self.assertIn("build",status["passedStages"])
                self.assertIn("error",status)
            self.assertEqual(a.digest(archive),r["diagnosticArchive"]["sha256"])
        else:self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_all_gates_with_fixture(self):
        r,out=self.run_gate()
        self.assertEqual(r["state"],"standalone_smoke_passed")
        self.assertEqual(self.calls,["prepare","build","EditMode","PlayMode","standalone"])
        archive=out/r["playerArchive"]["name"]
        with zipfile.ZipFile(archive) as z:
            self.assertIn("PLAYER-CHECKSUMS.json",z.namelist());self.assertIn(a.PLAYER,z.namelist());self.assertIsNone(z.testzip())
            self.assertTrue(json.loads(z.read("PLAYER-STATUS.json"))["accepted"])
            hashes=json.loads(z.read("PLAYER-CHECKSUMS.json"))
            import hashlib
            for p,h in hashes.items():self.assertEqual(hashlib.sha256(z.read(p)).hexdigest(),h)
        self.assertEqual(a.digest(archive),r["playerArchive"]["sha256"])
    def test_build_only_is_distinct(self):
        r,out=self.run_gate(build_only=True,host="Linux")
        self.assertEqual(r["state"],"built_not_launched");self.assertNotIn("standalone",self.calls);self.assertIn("UNLAUNCHED",r["playerArchive"]["name"])
    def test_nonwindows_blocks_launch(self):
        r,_=self.run_gate(host="Linux");self.assertEqual(r["stage"],"preflight");self.assertFalse(self.calls)
    def test_missing_editor(self):
        self.unity.unlink();r,_=self.run_gate();self.assertEqual(r["state"],"failed");self.assertFalse(self.calls)
    def test_source_tampering(self):
        (self.root/"asset.txt").write_text("changed");r,_=self.run_gate();self.assertEqual(r["state"],"failed");self.assertFalse(self.calls)
    def test_compile_errors(self):self.fails("compile","prepare")
    def test_missing_prepare(self):self.fails("missing_prepare","prepare")
    def test_wrong_editor_version(self):self.fails("version","prepare")
    def test_wrong_package_receipt(self):self.fails("wrong_package","prepare")
    def test_missing_lock_fails_before_build(self):
        (self.root/"Packages/packages-lock.json").unlink()
        r,out=self.run_gate();self.assertEqual(r["stage"],"package-resolution");self.assertEqual(self.calls,["prepare"])
        self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_wrong_lock_version(self):
        lock=self.root/"Packages/packages-lock.json";data=a.read_json(lock)
        data["dependencies"]["com.unity.render-pipelines.universal"]["version"]="17.0.3";a.write_json(lock,data)
        r,out=self.run_gate();self.assertEqual(r["stage"],"package-resolution");self.assertEqual(self.calls,["prepare"])
        self.assertIn("17.6.0",r["error"])
    def test_untrusted_lock_package_source(self):
        lock=self.root/"Packages/packages-lock.json";data=a.read_json(lock)
        data["dependencies"]["com.unity.test-framework"]["source"]="local";a.write_json(lock,data)
        r,_=self.run_gate();self.assertEqual(r["stage"],"package-resolution");self.assertIn("Unexpected package source",r["error"])
    def test_lock_mutation_never_retains_player(self):
        r,out=self.run_gate("postbuild_lock_tamper");self.assertEqual(r["state"],"failed");self.assertNotIn("diagnosticArchive",r)
        self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_hub_candidates_use_exact_66_version(self):
        paths=a.windows_editor_candidates({"ProgramW6432":str(self.base/"Program Files"),"ProgramFiles":str(self.base/"Program Files")})
        self.assertEqual(len(paths),1);self.assertEqual(paths[0].parts[-3:],(a.VERSION,"Editor","Unity.exe"))
    def test_normalize_quoted_and_folder_paths(self):
        installation=self.base/a.VERSION;exe=installation/"Editor/Unity.exe";exe.parent.mkdir(parents=True);exe.write_bytes(b"fixture")
        for raw in [str(installation),str(exe.parent),str(exe),'"'+str(exe)+'"',str(installation.parent)]:
            self.assertEqual(a.normalize_editor_path(raw),exe)
    def test_workstation_retries_invalid_then_valid_folder(self):
        self.ready_input();self.unity.unlink();installation=self.base/a.VERSION
        exe=installation/"Editor/Unity.exe";exe.parent.mkdir(parents=True);exe.write_bytes(b"fixture")
        answers=iter([str(self.base/"not installed"),'"'+str(installation)+'"'])
        r,out=self.run_gate(workstation=True,prompt=lambda _:next(answers))
        self.assertEqual(r["state"],"standalone_smoke_passed")
        self.assertEqual(a.read_json(out/"Evidence/workstation-ready.json")["unityPath"],str(exe))
    def test_workstation_rejects_wrong_version_folder(self):
        self.ready_input();old=self.base/"6000.0.35f1/Editor/Unity.exe";old.parent.mkdir(parents=True);old.write_bytes(b"fixture")
        self.unity=old
        r,out=self.run_gate(workstation=True,prompt=lambda _:str(old))
        self.assertEqual(r["state"],"failed");self.assertFalse(self.calls);self.assertIn("Three attempts",r["error"])
    def test_candidate_version_triplet_pinned(self):
        root=Path(__file__).resolve().parents[1]
        versions=a.read_json(root/"Packages/manifest.json")["dependencies"]
        self.assertTrue(all(versions[k]==v for k,v in a.DIRECT_PACKAGES.items()))
        self.assertEqual((root/"ProjectSettings/ProjectVersion.txt").read_text(),a.VERSION_TEXT)
        builder=(root/"Assets/DD40/Editor/PreviewBuilder.cs").read_text()
        self.assertTrue(all(v in builder for v in [a.VERSION,a.PLAYER,*a.PACKAGES.values()]))

    def test_stale_receipt(self):self.fails("stale","prepare")
    def test_empty_xml(self):self.fails("missing_xml","EditMode")
    def test_partial_test_inventory(self):self.fails("partial","EditMode")
    def test_wrong_test_inventory(self):self.fails("wrong","EditMode")
    def test_failed_test(self):self.fails("failed","EditMode")
    def test_failed_build(self):self.fails("build_failed","build")
    def test_x86_instead_of_x64(self):self.fails("x86","build")
    def test_incomplete_player(self):self.fails("incomplete","build")
    def test_scenic_albedos_required(self):self.fails("scenic_albedo_missing","standalone")
    def test_campaign_slots_required(self):self.fails("campaign_missing","standalone")
    def test_crystal_texture_required(self):self.fails("crystal_texture_missing","standalone")
    def test_extra_albedos_required(self):self.fails("extra_albedo_missing","standalone")
    def test_particle_masks_required(self):self.fails("particle_mask_missing","standalone")
    def test_course_switch_required(self):self.fails("course_switch_failed","standalone")
    def test_smoke_errors(self):self.fails("smoke_error","standalone")
    def test_reflection_required_for_full_smoke(self):self.fails("reflection_missing","standalone")
    def test_camera_required_for_full_smoke(self):self.fails("camera_missing","standalone")
    def test_degraded_presentation_not_accepted(self):self.fails("degraded_presentation","standalone")
    def test_legacy_reflection_exception_rejected(self):self.fails("legacy_reflection_exception","standalone")
    def test_scenic_details_missing(self):self.fails("missing_details","standalone")
    def test_promenade_missing(self):self.fails("missing_promenade","standalone")
    def test_overview_invalid(self):self.fails("overview_error","standalone")
    def test_practice_state_invalid(self):self.fails("practice_error","standalone")
    def test_missing_native_png(self):self.fails("missing_png","standalone")
    def test_truncated_native_png(self):self.fails("truncated_png","standalone")
    def test_playmode_failure_retains_diagnostic(self):self.fails("play_fail","PlayMode")
    def test_generated_urp_assets_are_allowed(self):
        r,out=self.run_gate("generated_assets");self.assertEqual(r["state"],"standalone_smoke_passed")
    def test_postbuild_player_tampering_blocks_all_archives(self):
        r,out=self.run_gate("postbuild_tamper");self.assertEqual(r["state"],"failed");self.assertNotIn("diagnosticArchive",r)
        self.assertIn("changed",r["diagnosticRetentionError"]);self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_postbuild_source_tampering_blocks_all_archives(self):
        r,out=self.run_gate("postbuild_source_tamper");self.assertEqual(r["state"],"failed");self.assertNotIn("diagnosticArchive",r)
        self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_windows_version_file_normalization(self):
        (self.root/"ProjectSettings/ProjectVersion.txt").write_bytes(b"\xef\xbb\xbf"+a.VERSION_TEXT.replace("\n","\r\n").encode("utf-8"))
        r,_=self.run_gate();self.assertEqual(r["state"],"standalone_smoke_passed")
    def test_wrong_editor_changeset_rejected(self):
        (self.root/"ProjectSettings/ProjectVersion.txt").write_text(a.VERSION_TEXT.replace(a.REVISION,"000000000000"))
        r,_=self.run_gate();self.assertEqual(r["state"],"failed");self.assertFalse(self.calls)
    def ready_input(self, value=1):
        (self.root/"ProjectSettings/ProjectSettings.asset").write_text(f"PlayerSettings:\n  activeInputHandler: {value}\n")
    def test_workstation_already_ready(self):
        self.ready_input(2)
        def unexpected(_):self.fail("Prompt unexpectedly shown")
        r,out=self.run_gate(workstation=True,prompt=unexpected)
        self.assertEqual(r["state"],"standalone_smoke_passed")
        self.assertEqual(self.calls,["prepare","build","EditMode","PlayMode","standalone"])
        self.assertEqual(json.loads((out/"Evidence/workstation-ready.json").read_text())["activeInputHandler"],2)
    def test_workstation_first_import_then_build(self):
        answers=iter(["YES",""])
        r,out=self.run_gate(workstation=True,prompt=lambda _:next(answers))
        self.assertEqual(r["state"],"standalone_smoke_passed")
        self.assertEqual(self.calls,["first-import","prepare","build","EditMode","PlayMode","standalone"])
        self.assertIn("first-import",r["completed"])
    def test_first_import_declined(self):
        r,out=self.run_gate(workstation=True,prompt=lambda _:"NO")
        self.assertEqual(r["stage"],"first-import");self.assertEqual(r["state"],"failed");self.assertFalse(self.calls)
        self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_first_import_input_still_disabled(self):
        answers=iter(["YES",""])
        r,out=self.run_gate("setup_bad",workstation=True,prompt=lambda _:next(answers))
        self.assertEqual(r["stage"],"first-import");self.assertEqual(self.calls,["first-import"])
        self.assertIn("not enabled",r["error"]);self.assertFalse(list(out.glob("*Windows*.zip")))
    def test_workstation_respects_existing_project_lock(self):
        self.ready_input();(self.root/"Temp").mkdir();(self.root/"Temp/UnityLockfile").write_text("fixture")
        r,out=self.run_gate(workstation=True,prompt=lambda _:"")
        self.assertIn("remains locked",r["error"]);self.assertFalse(self.calls);self.assertTrue((self.root/"Temp/UnityLockfile").exists())
    def test_workstation_custom_editor_selection(self):
        self.ready_input();alternative=self.base/"Unity.exe";self.unity.rename(alternative)
        r,out=self.run_gate(workstation=True,prompt=lambda _:str(alternative))
        self.assertEqual(r["state"],"standalone_smoke_passed")
        self.assertEqual(json.loads((out/"Evidence/workstation-ready.json").read_text())["unityPath"],str(alternative))
    def test_workstation_missing_editor_cancel(self):
        self.unity.unlink()
        r,out=self.run_gate(workstation=True,prompt=lambda _:"")
        self.assertIn("No editor selected",r["error"]);self.assertFalse(self.calls)
    def test_workstation_non_windows_stops(self):
        self.ready_input();r,out=self.run_gate(workstation=True,host="Linux")
        self.assertIn("interactive Windows",r["error"]);self.assertFalse(self.calls)
    def test_workstation_does_not_skip_legacy_input_setup(self):
        self.ready_input(0);r,out=self.run_gate(workstation=True,prompt=lambda _:"NO")
        self.assertEqual(r["stage"],"first-import");self.assertFalse(self.calls)
    def test_result_summary_includes_evidence(self):
        r,out=self.run_gate("compile")
        summary=(out/"READ-RESULT.txt").read_text()
        self.assertIn("failed",summary);self.assertIn("prepare",summary);self.assertIn("DD40-Native-Evidence.zip",summary)
        with zipfile.ZipFile(out/"DD40-Native-Evidence.zip") as z:
            self.assertIn("READ-RESULT.txt",z.namelist())
    def test_real_child_exit_status(self):
        self.assertEqual(a.run_process([sys.executable,"-c","raise SystemExit(7)"],self.root,dict(os.environ),5),7)
    def test_real_child_timeout(self):
        with self.assertRaisesRegex(a.GateError,"Process timeout"):
            a.run_process([sys.executable,"-c","import time; time.sleep(5)"],self.root,dict(os.environ),.1)
    def test_unexpected_unity_source(self):
        (self.root/"Assets").mkdir();(self.root/"Assets/Unexpected.cs").write_text("// unexpected");r,_=self.run_gate();self.assertEqual(r["state"],"failed");self.assertFalse(self.calls)

if __name__=="__main__":unittest.main(verbosity=2)
