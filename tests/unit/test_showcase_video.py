import importlib.util
import pathlib
import unittest
path = pathlib.Path(__file__).resolve().parents[2] / "scripts" / "check-showcase-video.py"
spec = importlib.util.spec_from_file_location("showcase_video", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
def fixture(w=1080,h=1920,seconds="150",audio=True,rotation=0):
    return {"format":{"duration":seconds,"format_name":"mov,mp4"},"streams":[{"codec_type":"video","width":w,"height":h,"side_data_list":[{"rotation":rotation}]}]+([{"codec_type":"audio"}] if audio else [])}
class VideoMetadataTests(unittest.TestCase):
    def test_valid_and_rotated(self):
        for data in [fixture(),fixture(1920,1080,rotation=90)]:
            required,preferred=module.inspect_metadata(data,".mp4")
            self.assertTrue(all(v for _,v in required+preferred))
    def test_wrong_orientation_duration_and_no_audio(self):
        required,_=module.inspect_metadata(fixture(1920,1080,"181",False),".mp4")
        self.assertFalse(any(v for _,v in required))
    def test_resolution_is_preference(self):
        required,preferred=module.inspect_metadata(fixture(720,1280),".mov")
        self.assertTrue(all(v for _,v in required))
        self.assertFalse(any(v for _,v in preferred))
    def test_invalid_duration(self):
        required,_=module.inspect_metadata(fixture(seconds="nan"),".mp4")
        self.assertFalse(required[0][1])
