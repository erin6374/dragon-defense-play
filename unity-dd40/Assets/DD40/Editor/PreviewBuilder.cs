using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEditor.Build.Reporting;
namespace DD40.Editor {
    public static class PreviewBuilder {
        const string ScenePath="Assets/DD40/FlightLab.unity";
        [MenuItem("DD40/Create Flight Lab Scene")]
        public static void Create(){
            var s=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            new GameObject("DD40 Flight Lab").AddComponent<FlightPreview>();
            EditorSceneManager.SaveScene(s,ScenePath);
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
            AssetDatabase.SaveAssets();
            Debug.Log("DD40 flight scene created. Verify Input System and URP in Project Settings, then press Play.");
        }
        [MenuItem("DD40/Build Windows Preview")]
        public static void Build(){
            if(!File.Exists(ScenePath))Create();
            Directory.CreateDirectory("Builds/Windows");
            var report=BuildPipeline.BuildPlayer(new[]{ScenePath},"Builds/Windows/DD40-FlightLab.exe",BuildTarget.StandaloneWindows64,BuildOptions.None);
            if(report.summary.result!=BuildResult.Succeeded)throw new Exception("Windows build failed: "+report.summary.result);
            Debug.Log("DD40 build succeeded.");
        }
    }
}
